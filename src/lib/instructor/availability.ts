import { WEEKDAYS } from '@/lib/enrollment/schemas';

/** مدة الجلسة بالدقائق؛ أقصر نافذة توافر تساويها (نفس قاعدة is_valid_weekly_schedule). */
const SESSION_MINUTES = 40;
/** نافذتان لليوم تكفيان (فترة صباحية وفترة مسائية). الفرض الحقيقي للقالب في القاعدة. */
export const WINDOWS_PER_DAY = 2;

export type AvailabilityWindow = { day: number; from: string; to: string };

const TIME_RE = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

function minutes(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

/** اسم حقل النموذج لنافذة معيّنة: from_6_0 / to_6_0. */
export function windowFieldName(kind: 'from' | 'to', day: number, index: number): string {
  return `${kind}_${day}_${index}`;
}

export type BuildResult =
  { ok: true; schedule: AvailabilityWindow[] } | { ok: false; error: string };

/** يبني الجدول من حقول النموذج ويتحقق منه (والقاعدة تعيد التحقق). نافذة فارغة الطرفين تُتجاهل. */
export function buildSchedule(get: (name: string) => string): BuildResult {
  const schedule: AvailabilityWindow[] = [];
  for (const { value: day, label } of WEEKDAYS) {
    const dayWindows: AvailabilityWindow[] = [];
    for (let i = 0; i < WINDOWS_PER_DAY; i += 1) {
      const from = get(windowFieldName('from', day, i)).trim();
      const to = get(windowFieldName('to', day, i)).trim();
      if (from === '' && to === '') continue;
      if (from === '' || to === '') {
        return { ok: false, error: `${label}: أكمل وقت البداية والنهاية أو امسحهما معًا.` };
      }
      if (!TIME_RE.test(from) || !TIME_RE.test(to)) {
        return { ok: false, error: `${label}: وقت غير صالح.` };
      }
      if (minutes(to) - minutes(from) < SESSION_MINUTES) {
        return {
          ok: false,
          error: `${label}: النافذة يجب أن تكون ${SESSION_MINUTES} دقيقة على الأقل وتنتهي بعد بدايتها.`,
        };
      }
      for (const prev of dayWindows) {
        if (minutes(from) < minutes(prev.to) && minutes(to) > minutes(prev.from)) {
          return { ok: false, error: `${label}: النافذتان متداخلتان.` };
        }
      }
      dayWindows.push({ day, from, to });
    }
    schedule.push(...dayWindows);
  }
  return { ok: true, schedule };
}

/** يقرأ jsonb القادم من القاعدة بأمان؛ يتجاهل أي عنصر لا يطابق الشكل. */
export function parseSchedule(value: unknown): AvailabilityWindow[] {
  if (!Array.isArray(value)) return [];
  const out: AvailabilityWindow[] = [];
  for (const w of value) {
    if (typeof w !== 'object' || w === null) continue;
    const { day, from, to } = w as Record<string, unknown>;
    if (
      typeof day === 'number' &&
      Number.isInteger(day) &&
      day >= 1 &&
      day <= 7 &&
      typeof from === 'string' &&
      typeof to === 'string' &&
      TIME_RE.test(from) &&
      TIME_RE.test(to)
    ) {
      out.push({ day, from, to });
    }
  }
  return out;
}

/** قيمة حقل مبدئية: النافذة رقم index في اليوم، إن وُجدت. */
export function windowValue(
  schedule: AvailabilityWindow[],
  day: number,
  index: number,
  kind: 'from' | 'to',
): string {
  const w = schedule.filter((s) => s.day === day).sort((a, b) => a.from.localeCompare(b.from))[
    index
  ];
  return w ? w[kind] : '';
}

export type SlotStatus = 'fits' | 'outside' | 'no_schedule' | 'no_slot';

export type InstructorSuggestion = {
  instructorId: string;
  displayName: string;
  slotStatus: SlotStatus;
  hasConflict: boolean;
  monthLoad: number;
  loadOk: boolean;
};

const SLOT_NOTES: Record<SlotStatus, string> = {
  fits: 'يناسب الموعد',
  outside: 'الموعد خارج أوقاته',
  no_schedule: 'لم يحدد أوقاته',
  no_slot: 'لا موعد مفضّل',
};

/** نص الخيار في قائمة التعيين: الاسم + حالة الموعد + التعارض + حمل الشهر. */
export function suggestionLabel(s: InstructorSuggestion): string {
  const parts = [SLOT_NOTES[s.slotStatus]];
  if (s.hasConflict) parts.push('يتعارض مع جلسة له');
  parts.push(`${s.monthLoad} جلسة خلال 30 يومًا`);
  if (!s.loadOk) parts.push('فوق السعة');
  return `${s.displayName} — ${parts.join(' · ')}`;
}

/** هل هو خيار مناسب تمامًا (يوضع علامة ✓ في القائمة). */
export function isIdealSuggestion(s: InstructorSuggestion): boolean {
  return s.slotStatus === 'fits' && !s.hasConflict && s.loadOk;
}
