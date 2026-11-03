/** حسابات عرض الأسعار الخالصة. الأسعار نفسها تأتي من القاعدة (program_plans) لا من الكود. */

export type PricedPlan = { sessionsCount: number; priceTotal: number };

/** سعر الجلسة الواحدة في الخطة (مقرَّب لقرشين). 0 إن كان عدد الجلسات غير صالح. */
export function pricePerSession(plan: PricedPlan): number {
  if (!Number.isFinite(plan.priceTotal) || plan.sessionsCount < 1) return 0;
  return Math.round((plan.priceTotal / plan.sessionsCount) * 100) / 100;
}

/** أقل سعر جلسة بين الخطط، أو null إن لم توجد خطط. */
export function lowestPerSession(plans: readonly PricedPlan[]): number | null {
  if (plans.length === 0) return null;
  return Math.min(...plans.map(pricePerSession));
}

/**
 * معرّف الخطة الأقل تكلفة للجلسة، فقط حين تتفاوت الأسعار فعلًا.
 * (نعرض شارة «الأقل تكلفة للجلسة» حقيقةً محسوبة، لا ادعاءً تسويقيًا.)
 */
export function bestValueIndex(plans: readonly PricedPlan[]): number | null {
  if (plans.length < 2) return null;
  const per = plans.map(pricePerSession);
  const min = Math.min(...per);
  if (per.every((p) => p === min)) return null;
  return per.indexOf(min);
}
