import { z } from 'zod';

/** بلاغات وتأجيل وتقييم الجلسات. القاعدة تعيد التحقق من كل شيء؛ هذه طبقة رسائل واضحة بالعربية. */

export const INCIDENT_CATEGORIES = [
  'child_safety',
  'wellbeing_concern',
  'conduct',
  'session_control',
  'technical',
  'other',
] as const;

export const INCIDENT_CATEGORY_LABELS: Record<(typeof INCIDENT_CATEGORIES)[number], string> = {
  child_safety: 'سلامة الطفل',
  wellbeing_concern: 'قلق على الطفل نفسيًا',
  conduct: 'سلوك غير لائق',
  session_control: 'الجلسة خرجت عن السيطرة',
  technical: 'مشكلة تقنية',
  other: 'أخرى',
};

/** الفئات التي تُعامل عاجلة دائمًا في القاعدة (لا يقررها المُبلّغ). */
export const ALWAYS_URGENT: ReadonlySet<string> = new Set(['child_safety', 'wellbeing_concern']);

export const INCIDENT_STATUS_LABELS = {
  open: 'مفتوح',
  in_progress: 'قيد المتابعة',
  resolved: 'تم الحل',
} as const;

export const CHANGE_STATUS_LABELS = {
  pending: 'بانتظار القرار',
  approved: 'تمت الموافقة',
  rejected: 'مرفوض',
  cancelled: 'ملغى',
} as const;

export const incidentSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  category: z.enum(INCIDENT_CATEGORIES, 'اختر نوع البلاغ'),
  severity: z.enum(['normal', 'urgent']).default('normal'),
  description: z
    .string()
    .trim()
    .min(10, 'اكتب ما حدث في سطر أو اثنين على الأقل')
    .max(4000, 'الوصف طويل جدًا (4000 حرف كحد أقصى)'),
});

export const changeRequestSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  proposedLocal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'اختر الموعد المقترح (تاريخ ووقت)'),
  reason: z
    .string()
    .trim()
    .min(3, 'اكتب سبب التأجيل')
    .max(1000, 'السبب طويل جدًا (1000 حرف كحد أقصى)'),
});

const rating = (message: string) =>
  z.coerce.number(message).int(message).min(1, message).max(5, message);

export const feedbackSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  understanding: rating('قيّم مدى فهم طفلك للجلسة (1–5)'),
  comfort: rating('قيّم راحة طفلك أثناء الجلسة (1–5)'),
  wantsToContinue: z.enum(['yes', 'no'], 'هل يرغب طفلك في المتابعة؟'),
  comment: z.string().trim().max(1000, 'الملاحظة طويلة جدًا (1000 حرف كحد أقصى)').optional(),
});

export const changeDecisionSchema = z.object({
  requestId: z.uuid('طلب غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(1000, 'الملاحظة طويلة جدًا').optional(),
});

export const incidentUpdateSchema = z.object({
  incidentId: z.uuid('بلاغ غير صالح'),
  status: z.enum(['open', 'in_progress', 'resolved'], 'حالة غير صالحة'),
  note: z.string().trim().max(2000, 'الملاحظة طويلة جدًا (2000 حرف كحد أقصى)').optional(),
});

/**
 * يحوّل قيمة `datetime-local` (بلا منطقة زمنية، وتُدخَل بتوقيت القاهرة) إلى لحظة ISO بتوقيت UTC.
 * يراعي التوقيت الصيفي في مصر بحساب فرق التوقيت الفعلي عند تلك اللحظة، لا بقيمة ثابتة.
 * يرجع null لقيمة غير صالحة.
 */
export function cairoLocalToIso(local: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const probe = new Date(asUtc);
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== mo - 1 ||
    probe.getUTCDate() !== d ||
    probe.getUTCHours() !== h ||
    probe.getUTCMinutes() !== mi
  ) {
    return null;
  }

  const offsetAt = (instant: number): number => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Cairo',
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(new Date(instant));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const shown = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
    return shown - Math.floor(instant / 60000) * 60000;
  };

  // أولًا نفترض أن الإدخال UTC فنحسب الفرق، ثم نعيد الحساب عند اللحظة المصحّحة (يغطي حدود التحويل الصيفي).
  const first = asUtc - offsetAt(asUtc);
  const second = asUtc - offsetAt(first);
  return new Date(second).toISOString();
}
