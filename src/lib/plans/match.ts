/** ما يعرّف باقة بين الفئات العمرية: الباقات المتطابقة في العدد والمدة والسعر هي «نفسها» عند المستخدم. */
export type PlanKey = { sessionsCount: number; durationMonths: number; priceTotal: number };

/**
 * الباقة المكافئة لباقة مطلوبة داخل باقات فئة الابن. تُعرض الباقات العامة مدموجة بين الفئات،
 * فقد يحمل رابط الباقة معرّفًا من فئة أخرى؛ نطابقه بالعدد والمدة والسعر. undefined إن لم توجد مطابقة.
 */
export function matchEquivalentPlan<T extends PlanKey>(
  plans: readonly T[],
  wanted: PlanKey | undefined,
): T | undefined {
  if (!wanted) return undefined;
  return plans.find(
    (p) =>
      p.sessionsCount === wanted.sessionsCount &&
      p.durationMonths === wanted.durationMonths &&
      p.priceTotal === wanted.priceTotal,
  );
}
