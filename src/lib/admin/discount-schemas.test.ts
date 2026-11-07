import { describe, expect, it } from 'vitest';

import { createDiscountSchema, setDiscountActiveSchema } from './discount-schemas';

describe('createDiscountSchema', () => {
  it('يطبّع الكود بأحرف كبيرة ويقبل نسبة', () => {
    const r = createDiscountSchema.parse({ code: ' launch20 ', kind: 'percent', value: '20' });
    expect(r.code).toBe('LAUNCH20');
    expect(r.value).toBe(20);
    expect(r.maxUses).toBeUndefined();
  });

  it('يقرأ الحد الأقصى للاستخدام والتاريخ', () => {
    const r = createDiscountSchema.parse({
      code: 'EARLY',
      kind: 'fixed',
      value: '500',
      maxUses: '50',
      validUntil: '2027-01-31',
    });
    expect(r.maxUses).toBe(50);
    expect(r.validUntil).toBe('2027-01-31');
  });

  it('الافتراضي مرة واحدة لكل ولي أمر، ويقبل «بلا حد» وتاريخ بدء موسمي', () => {
    const base = { code: 'EID26', kind: 'percent', value: '15' };
    expect(createDiscountSchema.parse(base).maxPerGuardian).toBe(1);
    expect(
      createDiscountSchema.parse({ ...base, maxPerGuardian: 'unlimited' }).maxPerGuardian,
    ).toBeNull();
    expect(createDiscountSchema.parse({ ...base, maxPerGuardian: '3' }).maxPerGuardian).toBe(3);
    expect(createDiscountSchema.parse({ ...base, validFrom: '2027-03-01' }).validFrom).toBe(
      '2027-03-01',
    );
    expect(createDiscountSchema.safeParse({ ...base, maxPerGuardian: '0' }).success).toBe(false);
  });

  it('يرفض انتهاءً قبل البدء', () => {
    const r = createDiscountSchema.safeParse({
      code: 'EID26',
      kind: 'percent',
      value: '15',
      validFrom: '2027-03-10',
      validUntil: '2027-03-01',
    });
    expect(r.success).toBe(false);
  });

  it('يرفض نسبة فوق 100 وقيمة غير موجبة', () => {
    expect(
      createDiscountSchema.safeParse({ code: 'ABC', kind: 'percent', value: '150' }).success,
    ).toBe(false);
    expect(createDiscountSchema.safeParse({ code: 'ABC', kind: 'fixed', value: '0' }).success).toBe(
      false,
    );
  });

  it('يرفض كودًا بحروف عربية أو مسافات داخلية أو قصيرًا', () => {
    expect(createDiscountSchema.safeParse({ code: 'خصم', kind: 'fixed', value: '5' }).success).toBe(
      false,
    );
    expect(
      createDiscountSchema.safeParse({ code: 'A B C', kind: 'fixed', value: '5' }).success,
    ).toBe(false);
    expect(createDiscountSchema.safeParse({ code: 'AB', kind: 'fixed', value: '5' }).success).toBe(
      false,
    );
  });

  it('يرفض حدًا غير صحيح', () => {
    expect(
      createDiscountSchema.safeParse({ code: 'ABC', kind: 'fixed', value: '5', maxUses: '0' })
        .success,
    ).toBe(false);
    expect(
      createDiscountSchema.safeParse({ code: 'ABC', kind: 'fixed', value: '5', maxUses: '1.5' })
        .success,
    ).toBe(false);
  });
});

describe('setDiscountActiveSchema', () => {
  it('يحوّل النص إلى منطقي', () => {
    expect(
      setDiscountActiveSchema.parse({ id: '3f2b8c1e-5d4a-4e7b-9a6c-1b2d3e4f5a6b', active: 'false' })
        .active,
    ).toBe(false);
  });
});
