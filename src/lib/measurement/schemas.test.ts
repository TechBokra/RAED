import { describe, expect, it } from 'vitest';

import {
  addItemsSchema,
  approveGroupSchema,
  childAnswersIn,
  collectAnswers,
  parseBulkItems,
  reviewSchema,
  setEnabledSchema,
  submitSchema,
  thresholdSchema,
} from './schemas';

const UUID = '11111111-1111-4111-8111-111111111111';
const group = { domain: 'social', ageBand: '10-12', source: 'trainer', form: 'A' };

describe('parseBulkItems', () => {
  it('بند في كل سطر ويتجاهل الفارغ والمسافات', () => {
    expect(parseBulkItems('  أول بند \n\n ثاني بند\r\n')).toEqual([
      { body: 'أول بند', reverse: false },
      { body: 'ثاني بند', reverse: false },
    ]);
  });
  it('«(ع)» في أول السطر بند عكسي', () => {
    expect(parseBulkItems('(ع) يتجنب الحديث مع الآخرين')).toEqual([
      { body: 'يتجنب الحديث مع الآخرين', reverse: true },
    ]);
  });
});

describe('addItemsSchema', () => {
  it('يقبل مجموعة صحيحة ويحوّل النص لبنود', () => {
    const r = addItemsSchema.safeParse({ ...group, text: 'بند أول\n(ع) بند ثانٍ' });
    expect(r.success && r.data.items).toHaveLength(2);
  });
  it('يرفض بنود الطفل في 6–9', () => {
    const r = addItemsSchema.safeParse({
      ...group,
      ageBand: '6-9',
      source: 'child',
      text: 'بند أول',
    });
    expect(r.success).toBe(false);
  });
  it('يرفض بندًا قصيرًا أو أكثر من 30 بندًا', () => {
    expect(addItemsSchema.safeParse({ ...group, text: 'ب' }).success).toBe(false);
    const many = Array.from({ length: 31 }, (_, i) => `بند رقم ${i + 1}`).join('\n');
    expect(addItemsSchema.safeParse({ ...group, text: many }).success).toBe(false);
  });
  it('يرفض نسخة أو مصدرًا غير معروف', () => {
    expect(addItemsSchema.safeParse({ ...group, form: 'C', text: 'بند أول' }).success).toBe(false);
    expect(addItemsSchema.safeParse({ ...group, source: 'x', text: 'بند أول' }).success).toBe(
      false,
    );
  });
});

describe('approveGroupSchema وsetEnabledSchema', () => {
  it('الاعتماد لا يقبل الطفل في 6–9', () => {
    expect(
      approveGroupSchema.safeParse({ ...group, ageBand: '6-9', source: 'child' }).success,
    ).toBe(false);
    expect(approveGroupSchema.safeParse(group).success).toBe(true);
  });
  it('الفتح والإغلاق نص true/false', () => {
    const on = setEnabledSchema.safeParse({ enabled: 'true' });
    expect(on.success && on.data.enabled).toBe(true);
    expect(setEnabledSchema.safeParse({ enabled: 'yes' }).success).toBe(false);
  });
});

describe('thresholdSchema', () => {
  const base = { domain: 'health', ageBand: '13-15' };
  it('الأدنى أصغر من الأعلى و≤ 100', () => {
    expect(thresholdSchema.safeParse({ ...base, low: '40', high: '70' }).success).toBe(true);
    expect(thresholdSchema.safeParse({ ...base, low: '70', high: '40' }).success).toBe(false);
    expect(thresholdSchema.safeParse({ ...base, low: '0', high: '40' }).success).toBe(false);
    expect(thresholdSchema.safeParse({ ...base, low: '40', high: '101' }).success).toBe(false);
  });
});

describe('الإجابات والمراجعة', () => {
  it('collectAnswers يلتقط الحقول a:<id> فقط', () => {
    const fd = new FormData();
    fd.set('a:abc', '3');
    fd.set('a:def', '');
    fd.set('other', '4');
    expect(collectAnswers(fd.entries())).toEqual([{ item: 'abc', value: 3 }]);
  });
  it('submitSchema يحصر القيمة 1–4 ويشترط إجابة واحدة', () => {
    const base = { enrollmentId: UUID, point: 'baseline', source: 'guardian' };
    expect(submitSchema.safeParse({ ...base, answers: [{ item: UUID, value: 4 }] }).success).toBe(
      true,
    );
    expect(submitSchema.safeParse({ ...base, answers: [{ item: UUID, value: 5 }] }).success).toBe(
      false,
    );
    expect(submitSchema.safeParse({ ...base, answers: [{ item: UUID, value: 2.5 }] }).success).toBe(
      false,
    );
    expect(submitSchema.safeParse({ ...base, answers: [] }).success).toBe(false);
  });
  it('reviewSchema يشترط نقطة معروفة', () => {
    expect(reviewSchema.safeParse({ enrollmentId: UUID, point: 'mid' }).success).toBe(true);
    expect(reviewSchema.safeParse({ enrollmentId: UUID, point: 'x' }).success).toBe(false);
  });
  it('الطفل يجيب من 10 سنوات', () => {
    expect(childAnswersIn('6-9')).toBe(false);
    expect(childAnswersIn('10-12')).toBe(true);
  });
});
