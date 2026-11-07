import { describe, expect, it } from 'vitest';

import { badgeFormSchema, buildBadgeRule, describeBadgeRule, newBadgeCode } from './badges';

const base = {
  name: 'شارة',
  description: '',
  ruleType: 'challenges_completed',
  domain: '',
  count: '5',
};

describe('badgeFormSchema', () => {
  it('يقبل قاعدة عدد التحديات ويحوّل الوصف الفارغ إلى null', () => {
    const r = badgeFormSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.count).toBe(5);
      expect(r.data.description).toBeNull();
    }
  });

  it('قاعدة المحور تشترط محورًا صحيحًا', () => {
    expect(badgeFormSchema.safeParse({ ...base, ruleType: 'domain_challenges' }).success).toBe(
      false,
    );
    expect(
      badgeFormSchema.safeParse({ ...base, ruleType: 'domain_challenges', domain: 'health' })
        .success,
    ).toBe(true);
    expect(
      badgeFormSchema.safeParse({ ...base, ruleType: 'domain_challenges', domain: 'xx' }).success,
    ).toBe(false);
  });

  it('يرفض عددًا خارج 1–9999 أو اسمًا قصيرًا أو نوعًا مجهولًا', () => {
    expect(badgeFormSchema.safeParse({ ...base, count: '0' }).success).toBe(false);
    expect(badgeFormSchema.safeParse({ ...base, count: '10000' }).success).toBe(false);
    expect(badgeFormSchema.safeParse({ ...base, name: 'ا' }).success).toBe(false);
    expect(badgeFormSchema.safeParse({ ...base, ruleType: 'other' }).success).toBe(false);
  });
});

describe('buildBadgeRule', () => {
  it('المحور يدخل في قاعدة المحور فقط', () => {
    expect(buildBadgeRule({ ruleType: 'domain_challenges', domain: 'social', count: 3 })).toEqual({
      type: 'domain_challenges',
      domain: 'social',
      count: 3,
    });
    expect(buildBadgeRule({ ruleType: 'correct_streak', domain: 'social', count: 3 })).toEqual({
      type: 'correct_streak',
      count: 3,
    });
  });
});

describe('describeBadgeRule', () => {
  it('يصف الأنواع الثلاثة بالعربية', () => {
    expect(describeBadgeRule({ type: 'challenges_completed', count: 10 })).toBe(
      'إتمام 10 من التحديات',
    );
    expect(describeBadgeRule({ type: 'correct_streak', count: 5 })).toBe('5 إجابات صحيحة متتالية');
    expect(describeBadgeRule({ type: 'domain_challenges', domain: 'health', count: 4 })).toBe(
      'إتمام 4 من التحديات في المحور صحي',
    );
  });

  it('قاعدة تالفة: نص آمن لا استثناء', () => {
    expect(describeBadgeRule(null)).toBe('قاعدة غير معروفة');
    expect(describeBadgeRule({ type: 'x', count: 1 })).toBe('قاعدة غير معروفة');
    expect(describeBadgeRule({ type: 'correct_streak' })).toBe('قاعدة غير معروفة');
  });
});

describe('newBadgeCode', () => {
  it('رمز لاتيني يطابق قيد القاعدة', () => {
    expect(newBadgeCode()).toMatch(/^[a-z][a-z0-9_]{1,59}$/);
  });
});
