import { describe, expect, it } from 'vitest';

import { bestValueIndex, lowestPerSession, pricePerSession } from './pricing';

describe('pricePerSession', () => {
  it('يقسم السعر الإجمالي على عدد الجلسات', () => {
    expect(pricePerSession({ sessionsCount: 12, priceTotal: 7200 })).toBe(600);
    expect(pricePerSession({ sessionsCount: 36, priceTotal: 18000 })).toBe(500);
  });
  it('يقرّب لقرشين', () => {
    expect(pricePerSession({ sessionsCount: 3, priceTotal: 100 })).toBe(33.33);
  });
  it('يرجع 0 للمدخلات غير الصالحة', () => {
    expect(pricePerSession({ sessionsCount: 0, priceTotal: 100 })).toBe(0);
    expect(pricePerSession({ sessionsCount: 5, priceTotal: Number.NaN })).toBe(0);
  });
});

describe('lowestPerSession', () => {
  it('null بلا خطط', () => {
    expect(lowestPerSession([])).toBeNull();
  });
  it('أقل سعر جلسة', () => {
    expect(
      lowestPerSession([
        { sessionsCount: 12, priceTotal: 7200 },
        { sessionsCount: 36, priceTotal: 18000 },
      ]),
    ).toBe(500);
  });
});

describe('bestValueIndex', () => {
  it('لا شارة لخطة واحدة', () => {
    expect(bestValueIndex([{ sessionsCount: 12, priceTotal: 7200 }])).toBeNull();
  });
  it('لا شارة حين تتساوى الأسعار', () => {
    expect(
      bestValueIndex([
        { sessionsCount: 12, priceTotal: 6000 },
        { sessionsCount: 36, priceTotal: 18000 },
      ]),
    ).toBeNull();
  });
  it('تحدد الخطة الأقل سعرًا للجلسة', () => {
    expect(
      bestValueIndex([
        { sessionsCount: 12, priceTotal: 7200 },
        { sessionsCount: 36, priceTotal: 18000 },
      ]),
    ).toBe(1);
  });
});
