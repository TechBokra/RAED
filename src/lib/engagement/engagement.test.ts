import { describe, expect, it } from 'vitest';

import {
  activeToggleSchema,
  addDays,
  cairoWeekStart,
  DEFAULT_ENGAGEMENT_CONFIG,
  engagementConfigFormSchema,
  engagementItemFormSchema,
  isActivitySlot,
  levelsToText,
  parseChallengeOptions,
  parseEngagementConfig,
  parseLevelsText,
  parsePassport,
  phraseFormSchema,
  phrasesForBand,
  pickPhrase,
  pointsRuleFormSchema,
} from './engagement';

describe('cairoWeekStart', () => {
  it('الأسبوع يبدأ السبت (يطابق القاعدة)', () => {
    expect(cairoWeekStart('2026-11-07')).toBe('2026-11-07'); // سبت
    expect(cairoWeekStart('2026-11-08')).toBe('2026-11-07'); // أحد
    expect(cairoWeekStart('2026-11-13')).toBe('2026-11-07'); // جمعة
    expect(cairoWeekStart('2026-11-14')).toBe('2026-11-14'); // سبت
  });
  it('addDays يعبر الشهر والسنة', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });
});

describe('parseChallengeOptions', () => {
  it('يبقي العناصر السليمة فقط', () => {
    expect(
      parseChallengeOptions([{ id: 'a', label: 'أ' }, { id: 1, label: 'x' }, null, { id: 'b' }]),
    ).toEqual([{ id: 'a', label: 'أ' }]);
    expect(parseChallengeOptions('x')).toEqual([]);
  });
});

describe('pickPhrase', () => {
  it('ثابتة لنفس البذرة ونقطة خارج المصفوفة غير ممكنة', () => {
    const list = ['أ', 'ب', 'ج'];
    expect(pickPhrase(list, 'c1-2026-11-08')).toBe(pickPhrase(list, 'c1-2026-11-08'));
    expect(list).toContain(pickPhrase(list, 'x') ?? '');
    expect(pickPhrase([], 'x')).toBeNull();
  });
});

describe('parseEngagementConfig / parsePassport', () => {
  it('الفاسد يرجع الافتراضي أو null', () => {
    expect(parseEngagementConfig({ weeklyGoal: 99 })).toEqual(DEFAULT_ENGAGEMENT_CONFIG);
    expect(parseEngagementConfig(null)).toEqual(DEFAULT_ENGAGEMENT_CONFIG);
    expect(parsePassport({ stamps: 'x' })).toBeNull();
  });
  it('الصالح يُقرأ', () => {
    const p = parsePassport({
      stamps: 2,
      plan_sessions: 12,
      percent: 16,
      by_domain: [{ domain: 'social', stamps: 2 }],
      level: { index: 2, of: 6, name: 'منطلق' },
      next_level: { name: 'صاعد', min_percent: 25 },
    });
    expect(p?.level.name).toBe('منطلق');
    expect(
      parseEngagementConfig({
        weeklyGoal: 3,
        windowDays: 4,
        levels: DEFAULT_ENGAGEMENT_CONFIG.levels,
      }).weeklyGoal,
    ).toBe(3);
  });
  it('اسم المرشد: الافتراضي «بوصلة» إن غاب، ويُقرأ إن وُجد', () => {
    const base = { weeklyGoal: 4, windowDays: 3, levels: DEFAULT_ENGAGEMENT_CONFIG.levels };
    expect(parseEngagementConfig(base).guideName).toBe('بوصلة');
    expect(parseEngagementConfig({ ...base, guideName: 'رفيق' }).guideName).toBe('رفيق');
  });
});

describe('parseLevelsText', () => {
  it('يقبل صيغة الاسم | النسبة ويعيدها نصًا', () => {
    const r = parseLevelsText('مستكشف | 0\nمنطلق | 10\nرائد | 100');
    expect(r.ok).toBe(true);
    if (r.ok) expect(levelsToText(r.levels)).toBe('مستكشف | 0\nمنطلق | 10\nرائد | 100');
  });
  it('يرفض: أقل من مستويين، أول مستوى ≠ 0، نسب غير تصاعدية، سطر مشوّه، نسبة خارج المدى', () => {
    expect(parseLevelsText('أ | 0').ok).toBe(false);
    expect(parseLevelsText('أ | 5\nب | 50').ok).toBe(false);
    expect(parseLevelsText('أ | 0\nب | 50\nج | 40').ok).toBe(false);
    expect(parseLevelsText('أ | 0\nب').ok).toBe(false);
    expect(parseLevelsText('أ | 0\nب | 101').ok).toBe(false);
    expect(parseLevelsText('أ | 0\nب | 1.5').ok).toBe(false);
  });
});

describe('نماذج الإعدادات', () => {
  it('الهدف الأسبوعي 1–6 ومهلة الإجابة 1–7', () => {
    const ok = { weeklyGoal: '4', windowDays: '3', guideName: 'بوصلة', levels: 'أ | 0\nب | 50' };
    expect(engagementConfigFormSchema.safeParse(ok).success).toBe(true);
    expect(engagementConfigFormSchema.safeParse({ ...ok, guideName: '  ' }).success).toBe(false);
    expect(engagementConfigFormSchema.safeParse({ ...ok, guideName: 'ا'.repeat(21) }).success).toBe(
      false,
    );
    expect(engagementConfigFormSchema.safeParse({ ...ok, weeklyGoal: '7' }).success).toBe(false);
    expect(engagementConfigFormSchema.safeParse({ ...ok, windowDays: '0' }).success).toBe(false);
  });
  it('قاعدة النقاط 0–500 ومفتاح بصيغة آمنة', () => {
    expect(
      pointsRuleFormSchema.safeParse({ key: 'mission_done', points: '15', active: 'on' }).success,
    ).toBe(true);
    expect(pointsRuleFormSchema.safeParse({ key: 'mission_done', points: '501' }).success).toBe(
      false,
    );
    expect(pointsRuleFormSchema.safeParse({ key: 'Bad Key', points: '5' }).success).toBe(false);
  });
  it('isActivitySlot', () => {
    expect(isActivitySlot('mission')).toBe(true);
    expect(isActivitySlot('x')).toBe(false);
  });
});

describe('نموذج النص البديل', () => {
  const base = {
    programSessionId: '3f2b8c1e-5a7d-4c9e-8b1a-2d4e6f8a0b1c',
    kind: 'mission',
    body: 'لاحظ اليوم متى تشعر بالفرح',
    status: 'published',
  };
  it('يقبل الصحيح ويرفض نصًا قصيرًا أو نوعًا/حالة مجهولة أو معرّفًا فاسدًا', () => {
    expect(engagementItemFormSchema.safeParse(base).success).toBe(true);
    expect(engagementItemFormSchema.safeParse({ ...base, body: 'اب' }).success).toBe(false);
    expect(engagementItemFormSchema.safeParse({ ...base, body: 'ا'.repeat(601) }).success).toBe(
      false,
    );
    expect(engagementItemFormSchema.safeParse({ ...base, kind: 'x' }).success).toBe(false);
    expect(engagementItemFormSchema.safeParse({ ...base, status: 'x' }).success).toBe(false);
    expect(engagementItemFormSchema.safeParse({ ...base, programSessionId: 'abc' }).success).toBe(
      false,
    );
  });
});

describe('activeToggleSchema', () => {
  const id = '00000000-0000-4000-8000-000000000001';
  it("'true' وحده يفعّل، وأي قيمة أخرى توقف، ومعرّف غير صالح يُرفض", () => {
    const on = activeToggleSchema.safeParse({ id, active: 'true' });
    expect(on.success && on.data.active).toBe(true);
    const off = activeToggleSchema.safeParse({ id, active: 'false' });
    expect(off.success && off.data.active).toBe(false);
    const odd = activeToggleSchema.safeParse({ id, active: 'yes' });
    expect(odd.success && odd.data.active).toBe(false);
    expect(activeToggleSchema.safeParse({ id: 'x', active: 'true' }).success).toBe(false);
  });
});

describe('phrasesForBand', () => {
  const rows = [
    { context: 'done', body: 'عامة', ageBand: null },
    { context: 'done', body: 'صغار', ageBand: '6-9' },
    { context: 'done', body: 'مراهقون', ageBand: '16-18' },
    { context: 'rest', body: 'راحة صغار', ageBand: '6-9' },
  ];
  it('عبارات فئة الطفل مع العامة لنفس السياق فقط', () => {
    expect(phrasesForBand(rows, 'done', '6-9')).toEqual(['عامة', 'صغار']);
    expect(phrasesForBand(rows, 'done', '16-18')).toEqual(['عامة', 'مراهقون']);
    expect(phrasesForBand(rows, 'rest', '16-18')).toEqual([]);
  });
  it('بلا فئة معروفة: العامة فقط فلا تصل نبرة فئة أخرى', () => {
    expect(phrasesForBand(rows, 'done', null)).toEqual(['عامة']);
  });
});

describe('phraseFormSchema والفئة العمرية', () => {
  const base = { context: 'done', body: 'عبارة جميلة' };
  it('الفارغ يعني كل الأعمار (null) والفئة الصحيحة تُقبل وغيرها تُرفض', () => {
    const all = phraseFormSchema.safeParse({ ...base, ageBand: '' });
    expect(all.success && all.data.ageBand).toBeNull();
    const one = phraseFormSchema.safeParse({ ...base, ageBand: '13-15' });
    expect(one.success && one.data.ageBand).toBe('13-15');
    expect(phraseFormSchema.safeParse({ ...base, ageBand: '5-6' }).success).toBe(false);
  });
});
