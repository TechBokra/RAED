import { describe, expect, it } from 'vitest';

import { matchEquivalentPlan } from './plan-match';

const plans = [
  { id: 'a', sessionsCount: 12, durationMonths: 3, priceTotal: 7200 },
  { id: 'b', sessionsCount: 36, durationMonths: 9, priceTotal: 18000 },
];

describe('matchEquivalentPlan', () => {
  it('يطابق بالعدد والمدة والسعر', () => {
    expect(
      matchEquivalentPlan(plans, { sessionsCount: 36, durationMonths: 9, priceTotal: 18000 })?.id,
    ).toBe('b');
  });
  it('لا مطابقة عند اختلاف أي عنصر أو غياب المطلوب', () => {
    expect(
      matchEquivalentPlan(plans, { sessionsCount: 12, durationMonths: 3, priceTotal: 7000 }),
    ).toBeUndefined();
    expect(matchEquivalentPlan(plans, undefined)).toBeUndefined();
  });
});
