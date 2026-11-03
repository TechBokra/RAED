import { describe, expect, it } from 'vitest';

import { planActiveSchema, planPriceSchema, sessionStatusSchema } from './schemas';

const id = '11111111-1111-4111-8111-111111111111';

describe('sessionStatusSchema', () => {
  it('يقبل approved وdraft فقط', () => {
    expect(sessionStatusSchema.safeParse({ sessionId: id, status: 'approved' }).success).toBe(true);
    expect(sessionStatusSchema.safeParse({ sessionId: id, status: 'published' }).success).toBe(
      false,
    );
    expect(sessionStatusSchema.safeParse({ sessionId: 'x', status: 'draft' }).success).toBe(false);
  });
});

describe('planActiveSchema', () => {
  it('يحوّل النص إلى منطقي', () => {
    const r = planActiveSchema.parse({ planId: id, active: 'true' });
    expect(r.active).toBe(true);
    expect(planActiveSchema.parse({ planId: id, active: 'false' }).active).toBe(false);
    expect(planActiveSchema.safeParse({ planId: id, active: 'yes' }).success).toBe(false);
  });
});

describe('planPriceSchema', () => {
  it('يقبل سعرًا صحيحًا ويرفض الصفر والسالب والحروف', () => {
    expect(planPriceSchema.parse({ planId: id, price: '7200' }).price).toBe(7200);
    expect(planPriceSchema.parse({ planId: id, price: '7200.50' }).price).toBe(7200.5);
    for (const bad of ['0', '-5', 'abc', '', '1e6', '12345678']) {
      expect(planPriceSchema.safeParse({ planId: id, price: bad }).success).toBe(false);
    }
  });
});
