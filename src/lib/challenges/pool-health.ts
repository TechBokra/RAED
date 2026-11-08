import { z } from 'zod';

/**
 * مؤشرات صحة مخزون التحديات (شكل ناتج الدالة admin_challenge_pool_health). القراءة متساهلة:
 * حقل ناقص = صفر، حتى لا تنكسر الصفحة لو تغيّر الشكل. الأرقام كلها أعداد بلا بيانات أطفال.
 */

const count = z.coerce.number().int().min(0).catch(0);

const matrixCell = z.object({
  age_band: z.string().catch(''),
  domain: z.string().catch(''),
  sessions: count,
  covered_sessions: count,
  published: count,
  unpublished: count,
});

const planRow = z.object({
  plan_id: z.string().catch(''),
  age_band: z.string().catch(''),
  name: z.string().catch(''),
  sessions_count: count,
  is_active: z.boolean().catch(false),
  covered_sessions: count,
  published_items: count,
});

const healthSchema = z.object({
  min_per_session: z.coerce.number().int().min(1).catch(3),
  matrix: z.array(matrixCell).catch([]),
  plans: z.array(planRow).catch([]),
  enrollments: z
    .object({
      active: count,
      without_today: count,
      empty_pool: count,
      low_pool: count,
      lowest: z
        .array(z.object({ enrollment_id: z.string().catch(''), remaining: count }))
        .catch([]),
    })
    .catch({ active: 0, without_today: 0, empty_pool: 0, low_pool: 0, lowest: [] }),
});

export type PoolHealth = z.infer<typeof healthSchema>;
export type PlanHealth = z.infer<typeof planRow>;

export function parsePoolHealth(value: unknown): PoolHealth {
  return healthSchema.parse(
    typeof value === 'object' && value !== null && !Array.isArray(value) ? value : {},
  );
}

export type CoverageLevel = 'full' | 'partial' | 'none';

/** تغطية خطة: كل جلساتها مغطّاة (full)، أو بعضها (partial)، أو لا شيء (none). */
export function planCoverage(plan: Pick<PlanHealth, 'sessions_count' | 'covered_sessions'>): {
  level: CoverageLevel;
  percent: number;
} {
  if (plan.sessions_count <= 0 || plan.covered_sessions <= 0) return { level: 'none', percent: 0 };
  const percent = Math.min(100, Math.round((plan.covered_sessions / plan.sessions_count) * 100));
  return { level: plan.covered_sessions >= plan.sessions_count ? 'full' : 'partial', percent };
}
