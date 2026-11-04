import { z } from 'zod';

/**
 * تقدّم الطفل: شكل ناتج الدالة child_progress في القاعدة. القراءة متساهلة (حقل ناقص = صفر)
 * حتى لا تنكسر الصفحة لو تغيّر الشكل، والأرقام كلها من الجداول الأصلية.
 */

const count = z.coerce.number().int().min(0).catch(0);

const enrollmentSchema = z.object({
  id: z.string(),
  status: z.string().catch(''),
  plan_name: z.string().catch(''),
  started_at: z.string().nullable().catch(null),
  sessions_planned: count,
  sessions_completed: count,
  sessions_upcoming: count,
});

const progressSchema = z.object({
  enrollment: enrollmentSchema.nullable().catch(null),
  domains: z.array(z.object({ domain: z.string(), total: count, completed: count })).catch([]),
  challenges: z
    .object({
      answered: count,
      correct: count,
      streak: count,
      weeks: z
        .array(z.object({ week_start: z.string(), answered: count, points: count }))
        .catch([]),
    })
    .catch({ answered: 0, correct: 0, streak: 0, weeks: [] }),
  points_total: count,
  badges: z.object({ earned: count, available: count }).catch({ earned: 0, available: 0 }),
  review: z
    .object({
      present: count,
      absent: count,
      objectives_met: count,
      objectives_partial: count,
      objectives_not_met: count,
      participation_avg: z.coerce.number().nullable().catch(null),
    })
    .optional()
    .catch(undefined),
});

export type ChildProgress = z.infer<typeof progressSchema>;

export function parseChildProgress(value: unknown): ChildProgress {
  return progressSchema.parse(typeof value === 'object' && value !== null ? value : {});
}

/** نسبة مئوية صحيحة 0..100 (0 إن كان المقام صفرًا). */
export function percent(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((part / whole) * 100)));
}
