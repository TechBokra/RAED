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

describe('أنواع مسار الأسبوع في النموذج', () => {
  it('تقبل الأنواع الجديدة بلا محور، وقاعدة محور الجلسات تشترط محورًا', () => {
    for (const ruleType of [
      'weekly_goal_streak',
      'sessions_attended',
      'missions_done',
      'reviews_done',
      'feedback_given',
    ]) {
      expect(badgeFormSchema.safeParse({ ...base, ruleType }).success).toBe(true);
    }
    expect(
      badgeFormSchema.safeParse({ ...base, ruleType: 'domain_sessions_completed' }).success,
    ).toBe(false);
    expect(
      badgeFormSchema.safeParse({
        ...base,
        ruleType: 'domain_sessions_completed',
        domain: 'social',
      }).success,
    ).toBe(true);
  });

  it('buildBadgeRule يبني النوع كما هو والمحور لقاعدة المحور فقط', () => {
    expect(buildBadgeRule({ ruleType: 'weekly_goal_streak', domain: 'social', count: 2 })).toEqual({
      type: 'weekly_goal_streak',
      count: 2,
    });
    expect(
      buildBadgeRule({ ruleType: 'domain_sessions_completed', domain: 'social', count: 2 }),
    ).toEqual({ type: 'domain_sessions_completed', domain: 'social', count: 2 });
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

  it('يصف قواعد مسار الأسبوع بالعربية', () => {
    expect(describeBadgeRule({ type: 'weekly_goal_streak', count: 4 })).toBe(
      'تحقيق الهدف الأسبوعي 4 أسابيع متتالية',
    );
    expect(describeBadgeRule({ type: 'sessions_attended', count: 10 })).toBe('حضور 10 من الجلسات');
    expect(describeBadgeRule({ type: 'missions_done', count: 3 })).toBe('إتمام 3 من مهام التطبيق');
    expect(describeBadgeRule({ type: 'reviews_done', count: 5 })).toBe('إتمام 5 من المراجعات');
    expect(describeBadgeRule({ type: 'feedback_given', count: 5 })).toBe('تقييم 5 من الجلسات');
    expect(
      describeBadgeRule({ type: 'domain_sessions_completed', domain: 'social', count: 2 }),
    ).toContain('حضور 2 من الجلسات في المحور');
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

describe('قاعدة الشارة الموسمية', () => {
  const season = '00000000-0000-4000-8000-000000000001';
  it('تشترط موسمًا بمعرّف صالح وتبني القاعدة به', () => {
    expect(badgeFormSchema.safeParse({ ...base, ruleType: 'season_activities' }).success).toBe(
      false,
    );
    expect(
      badgeFormSchema.safeParse({ ...base, ruleType: 'season_activities', season: 'x' }).success,
    ).toBe(false);
    const r = badgeFormSchema.safeParse({ ...base, ruleType: 'season_activities', season });
    expect(r.success).toBe(true);
    expect(buildBadgeRule({ ruleType: 'season_activities', domain: '', season, count: 5 })).toEqual(
      {
        type: 'season_activities',
        season,
        count: 5,
      },
    );
  });
  it('الوصف يذكر اسم الموسم أو يقول إنه محذوف', () => {
    const rule = { type: 'season_activities', season, count: 5 };
    expect(describeBadgeRule(rule, new Map([[season, 'رمضان']]))).toBe(
      'إتمام 5 من الأنشطة خلال موسم رمضان',
    );
    expect(describeBadgeRule(rule)).toContain('غير معروف');
  });
});
