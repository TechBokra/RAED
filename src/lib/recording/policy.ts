import { z } from 'zod';

/**
 * سياسة تسجيل الجلسات: مصدر واحد للأرقام والنصوص.
 *
 * التسجيل لضبط الجودة ومراجعة الشكاوى فقط، لفترة محددة تُضبط من اللوحة (مفتاح `sessions.recording`).
 * مدة الحفظ رقم يُعرض لولي الأمر في أكثر من شاشة؛ لذلك كل الجُمل تُبنى من هنا فلا تتناقض شاشتان
 * (وعدٌ لولي الأمر عن تسجيل فيه ابنه، لا تفصيل تنسيقي). مغلق افتراضيًا، وتبدأ المدة من بداية التسجيل نفسه.
 * التحقق مكرَّر في القاعدة (`admin_set_policy_setting`) وهذا الملف يطابقه.
 */

export const RECORDING_KEY = 'sessions.recording';
export const RECORDING_MIN_DAYS = 1;
export const RECORDING_MAX_DAYS = 90;

export type RecordingConfig = { enabled: boolean; retentionDays: number };

export const DEFAULT_RECORDING: RecordingConfig = { enabled: false, retentionDays: 7 };

/** خيارات سريعة في الشاشة (الرقم الحر مسموح ضمن النطاق). */
const RETENTION_PRESETS = [
  { days: 7, label: 'أسبوع' },
  { days: 14, label: 'أسبوعان' },
  { days: 30, label: 'شهر' },
  { days: 60, label: 'شهران' },
  { days: 90, label: 'ثلاثة أشهر' },
] as const;

const stored = z.object({
  enabled: z.boolean(),
  retentionDays: z.number().int().min(RECORDING_MIN_DAYS).max(RECORDING_MAX_DAYS),
});

/** يقرأ القيمة المخزَّنة؛ أي تلف يرجع للافتراضي المغلق (الأقل ضررًا). */
export function parseRecordingConfig(raw: unknown): RecordingConfig {
  const r = stored.safeParse(raw);
  return r.success ? r.data : DEFAULT_RECORDING;
}

export const recordingFormSchema = z.object({
  enabled: z.enum(['true', 'false']).transform((v) => v === 'true'),
  retentionDays: z.coerce
    .number('مدة الحفظ: اكتب رقمًا')
    .int('مدة الحفظ: رقم صحيح')
    .min(RECORDING_MIN_DAYS, `مدة الحفظ: لا تقل عن ${RECORDING_MIN_DAYS}`)
    .max(RECORDING_MAX_DAYS, `مدة الحفظ: لا تزيد على ${RECORDING_MAX_DAYS} يومًا`),
});

/** المدة بالعربية: رقم خارج الخيارات يُعرض بالأيام كما هو، لا يُقرَّب لأقرب خيار. */
export function retentionLabel(days: number): string {
  const known = RETENTION_PRESETS.find((p) => p.days === days);
  if (known) return known.label;
  if (days === 1) return 'يوم واحد';
  if (days === 2) return 'يومان';
  if (days <= 10) return `${days} أيام`;
  return `${days} يومًا`;
}

/** الإفصاح الذي يراه ولي الأمر والمدرب. لا يُعرض إن كان التسجيل مغلقًا. */
export function recordingNotice(days: number): string {
  return `تُسجَّل الجلسات لأغراض الأمان ومراجعة جودة التدريب والشكاوى، وتُحذف تلقائيًا بعد ${retentionLabel(days)}. لا يُنشر التسجيل ولا يطّلع عليه إلا من تخوّله إدارة المنصة، وتُسجَّل كل مشاهدة له.`;
}

/** جملة مربع الموافقة في شاشة الاشتراك. */
export function consentLabel(days: number): string {
  return `أوافق على تسجيل جلسات ابني وحفظها لمدة ${retentionLabel(days)} لأغراض الأمان ومراجعة الجودة والشكاوى، ثم تُحذف تلقائيًا. يمكنني سحب موافقتي في أي وقت من صفحة الاشتراك.`;
}

// ── اختيار التسجيلات المنتهية للحذف ─────────────────────────────

const ROOM_PREFIX = 'raed-';

export type RecordingRow = {
  id: string;
  roomName: string;
  /** ISO؛ فارغ إن لم يُعرف. */
  startedAt: string;
  durationSeconds: number;
  status: string;
};

/** رقم الجلسة من اسم غرفتها، أو null إن لم تكن غرفة جلسة من منصتنا. */
export function sessionIdFromRoom(roomName: string): string | null {
  if (!roomName.startsWith(ROOM_PREFIX)) return null;
  const id = roomName.slice(ROOM_PREFIX.length);
  return /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

/**
 * التسجيلات التي مرّت مدة حفظها. الحذف لا رجعة فيه ويجري من مهمة لا يراقبها أحد، فالقرار هنا متحفّظ:
 * لا يُمَسّ ما هو خارج غرف رائد (قد يشارك الحساب مشروعًا آخر)، ولا ما بلا تاريخ بداية (الشك يمنع الحذف)،
 * ولا ما لا يزال يُسجَّل، ولا شيء إن كانت المدة غير صالحة (صفر كان سيجعل «الآن» حدًّا لكل شيء).
 */
export function expiredRecordings(
  recordings: RecordingRow[],
  retentionDays: number,
  now: number = Date.now(),
): RecordingRow[] {
  if (!Number.isInteger(retentionDays) || retentionDays < RECORDING_MIN_DAYS) return [];
  const cutoff = now - retentionDays * 24 * 60 * 60 * 1000;
  return recordings.filter((r) => {
    if (r.status === 'in-progress') return false;
    if (sessionIdFromRoom(r.roomName) === null) return false;
    const t = Date.parse(r.startedAt);
    if (!r.startedAt || Number.isNaN(t)) return false;
    return t < cutoff;
  });
}
