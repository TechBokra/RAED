import { z } from 'zod';

/**
 * التقرير الأسبوعي: أسبوع مصري من السبت إلى الجمعة بتوقيت القاهرة (يطابق cairo_week_start في القاعدة).
 */

const MS_DAY = 86_400_000;

function parseDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? date : null;
}

function fmt(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** بداية الأسبوع (السبت) للتاريخ YYYY-MM-DD؛ null لتاريخ غير صالح. */
export function weekStartFor(iso: string): string | null {
  const date = parseDate(iso);
  if (!date) return null;
  const back = (date.getUTCDay() + 1) % 7; // السبت=0، الأحد=1 … الجمعة=6
  return fmt(new Date(date.getTime() - back * MS_DAY));
}

/** بداية أسبوع «الأسبوع الماضي» كاملًا بالنسبة لتاريخ اليوم. */
export function previousWeekStart(todayIso: string): string | null {
  const start = weekStartFor(todayIso);
  const date = start ? parseDate(start) : null;
  return date ? fmt(new Date(date.getTime() - 7 * MS_DAY)) : null;
}

/** نهاية الأسبوع (الجمعة) من بدايته. */
export function weekEnd(weekStartIso: string): string | null {
  const date = parseDate(weekStartIso);
  return date ? fmt(new Date(date.getTime() + 6 * MS_DAY)) : null;
}

const count = z.number().int().min(0).catch(0);
const nullableNumber = z.number().nullable().catch(null);
const nullableText = z.string().nullable().catch(null);

const sessionSchema = z.object({
  position: z.number().int().catch(0),
  title: nullableText,
  domain: nullableText,
  at: nullableText,
  attendance: nullableText,
  objectives_met: nullableText,
  summary: nullableText,
  home_recommendation: nullableText,
});

const metricsSchema = z.object({
  sessions_total: count,
  sessions_present: count,
  sessions_absent: count,
  objectives_met: count,
  objectives_partial: count,
  objectives_not_met: count,
  participation_avg: nullableNumber,
  sessions: z.array(sessionSchema).catch([]),
  challenges_assigned: count,
  challenges_answered: count,
  challenges_correct: count,
  avg_time_ms: nullableNumber,
  points_earned: count,
  badges: z.array(z.string()).catch([]),
});

export type WeeklyMetrics = z.infer<typeof metricsSchema>;

/** يقرأ مقاييس التقرير المخزّنة بتساهل: الحقول الناقصة تصبح أصفارًا لا أخطاء. */
export function parseMetrics(value: unknown): WeeklyMetrics {
  return metricsSchema.parse(typeof value === 'object' && value !== null ? value : {});
}

export const publishReportSchema = z.object({
  reportId: z.uuid('تقرير غير صالح'),
  note: z.string().trim().max(2000, 'التوصية طويلة (الحد 2000 حرف)').optional(),
});
