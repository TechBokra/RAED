import { z } from 'zod';

/** موسم تحدده الإدارة (قرار المالك 8 نوفمبر): اسم وتاريخان بتوقيت القاهرة ورسالة ثابتة قصيرة. */

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(v: string): boolean {
  if (!DATE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
}

function daysBetween(from: string, to: string): number {
  const f = from.split('-').map(Number) as [number, number, number];
  const t = to.split('-').map(Number) as [number, number, number];
  return Math.round((Date.UTC(t[0], t[1] - 1, t[2]) - Date.UTC(f[0], f[1] - 1, f[2])) / 86_400_000);
}

const MAX_SEASON_DAYS = 120;

export const seasonFormSchema = z
  .object({
    id: z.uuid('موسم غير صالح').optional(),
    name: z.string().trim().min(2, 'اكتب اسم الموسم').max(60, 'الاسم طويل (60 حرفًا)'),
    startsOn: z.string().trim().refine(isRealDate, 'تاريخ البداية غير صالح'),
    endsOn: z.string().trim().refine(isRealDate, 'تاريخ النهاية غير صالح'),
    message: z
      .string()
      .trim()
      .max(200, 'الرسالة طويلة (200 حرف)')
      .refine((v) => v === '' || v.length >= 3, 'الرسالة 3 أحرف على الأقل أو اتركها فارغة')
      .transform((v) => (v === '' ? null : v)),
  })
  .superRefine((v, ctx) => {
    if (!isRealDate(v.startsOn) || !isRealDate(v.endsOn)) return;
    const span = daysBetween(v.startsOn, v.endsOn);
    if (span < 0) {
      ctx.addIssue({ code: 'custom', path: ['endsOn'], message: 'النهاية قبل البداية' });
    } else if (span > MAX_SEASON_DAYS) {
      ctx.addIssue({
        code: 'custom',
        path: ['endsOn'],
        message: `الموسم لا يزيد على ${MAX_SEASON_DAYS} يومًا`,
      });
    }
  });

export const seasonActiveSchema = z.object({
  id: z.uuid('موسم غير صالح'),
  active: z.preprocess((v) => v === 'true', z.boolean()),
});

export type SeasonState = 'upcoming' | 'current' | 'ended';

/** حالة الموسم بالنسبة لتاريخ اليوم (YYYY-MM-DD)؛ الحدّان شاملان. */
export function seasonState(startsOn: string, endsOn: string, today: string): SeasonState {
  if (today < startsOn) return 'upcoming';
  if (today > endsOn) return 'ended';
  return 'current';
}

export const SEASON_STATE_LABELS: Record<SeasonState, string> = {
  upcoming: 'قادم',
  current: 'جارٍ الآن',
  ended: 'انتهى',
};
