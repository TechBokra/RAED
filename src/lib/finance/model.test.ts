import { describe, expect, it } from 'vitest';

import {
  costsFormSchema,
  DEFAULT_COSTS,
  DEFAULT_INSTALLMENTS,
  DEFAULT_PAYMENTS,
  installmentsFormSchema,
  isOverdue,
  parseCostsConfig,
  parseInstallmentsConfig,
  parsePaymentsConfig,
  parsePercents,
  planMargin,
  schemeFormSchema,
  splitInstallments,
} from './model';

describe('splitInstallments', () => {
  it('يقسم بالنسب والأخير يمتص فرق التقريب', () => {
    const parts = splitInstallments(100.01, [33.33, 33.33, 33.34], 30);
    expect(parts.map((p) => p.amount)).toEqual([33.33, 33.33, 33.35]);
    expect(parts.map((p) => p.dueOffsetDays)).toEqual([0, 30, 60]);
  });

  it('المجموع يطابق المبلغ دائمًا', () => {
    for (const total of [5760, 5761.37, 7199.99, 1]) {
      const sum = splitInstallments(total, [40, 30, 30], 30).reduce(
        (a, p) => a + p.amount * 100,
        0,
      );
      expect(Math.round(sum)).toBe(Math.round(total * 100));
    }
  });

  it('خطة 7200 بخصم 20% ثلاث دفعات = 2304 و1728 و1728', () => {
    expect(splitInstallments(5760, [40, 30, 30], 30).map((p) => p.amount)).toEqual([
      2304, 1728, 1728,
    ]);
  });
});

describe('parsePercents', () => {
  it('يقبل فواصل متنوعة', () => {
    expect(parsePercents('40 30 30')).toEqual([40, 30, 30]);
    expect(parsePercents('50/50')).toEqual([50, 50]);
    expect(parsePercents('34، 33، 33')).toEqual([34, 33, 33]);
  });
  it('يرفض مجموعًا غير 100 أو عددًا غير مسموح', () => {
    expect(parsePercents('50 40')).toBeNull();
    expect(parsePercents('100')).toBeNull();
    expect(parsePercents('10 10 10 10 10 10 40')).toBeNull();
    expect(parsePercents('0 100')).toBeNull();
    expect(parsePercents('a b')).toBeNull();
  });
});

describe('schemeFormSchema', () => {
  it('يحوّل النص إلى نسب', () => {
    const r = schemeFormSchema.safeParse({
      name: 'ثلاث دفعات',
      percents: '40 30 30',
      intervalDays: '30',
    });
    expect(r.success && r.data.percents).toEqual([40, 30, 30]);
  });
  it('يرفض نسبًا خاطئة وفاصلًا خارج المدى', () => {
    expect(
      schemeFormSchema.safeParse({ name: 'س', percents: '60 20', intervalDays: '30' }).success,
    ).toBe(false);
    expect(
      schemeFormSchema.safeParse({ name: 'نموذج', percents: '50 50', intervalDays: '3' }).success,
    ).toBe(false);
  });
});

describe('الإعدادات: الافتراضيات والتحقق', () => {
  it('قيمة فاسدة أو غائبة ترجع للافتراضي (الأقساط مغلقة)', () => {
    expect(parseInstallmentsConfig(null)).toEqual(DEFAULT_INSTALLMENTS);
    expect(parseInstallmentsConfig({ enabled: 'yes' })).toEqual(DEFAULT_INSTALLMENTS);
    expect(DEFAULT_INSTALLMENTS.enabled).toBe(false);
    expect(DEFAULT_INSTALLMENTS.autoPause).toBe(false);
    expect(parseCostsConfig(undefined)).toEqual(DEFAULT_COSTS);
    expect(parsePaymentsConfig({ provider: 'stripe' })).toEqual(DEFAULT_PAYMENTS);
    expect(DEFAULT_PAYMENTS.provider).toBe('manual');
  });

  it('قيمة سليمة تُقرأ كما هي', () => {
    const v = { enabled: true, graceDays: 10, remindDaysBefore: 2, autoPause: true };
    expect(parseInstallmentsConfig(v)).toEqual(v);
  });

  it('نموذج الأقساط يرفض قيمًا خارج المدى', () => {
    const base = { enabled: 'true', graceDays: '7', remindDaysBefore: '3', autoPause: 'false' };
    expect(installmentsFormSchema.safeParse(base).success).toBe(true);
    expect(installmentsFormSchema.safeParse({ ...base, graceDays: '-1' }).success).toBe(false);
    expect(installmentsFormSchema.safeParse({ ...base, graceDays: '61' }).success).toBe(false);
    expect(installmentsFormSchema.safeParse({ ...base, remindDaysBefore: '1.5' }).success).toBe(
      false,
    );
  });

  it('نموذج التكلفة يرفض السالب', () => {
    expect(
      costsFormSchema.safeParse({ trainerSessionRate: '120', supervisorSessionRate: '40' }).success,
    ).toBe(true);
    expect(
      costsFormSchema.safeParse({ trainerSessionRate: '-1', supervisorSessionRate: '40' }).success,
    ).toBe(false);
  });
});

describe('planMargin', () => {
  it('هامش خطة 12 جلسة بالتقدير الافتراضي', () => {
    expect(planMargin(7200, 12, DEFAULT_COSTS)).toEqual({
      cost: 1800,
      margin: 5400,
      marginPct: 75,
    });
  });
  it('سعر صفر لا يقسم على صفر', () => {
    expect(planMargin(0, 12, DEFAULT_COSTS).marginPct).toBe(0);
  });
});

describe('isOverdue', () => {
  it('يوم الموعد ليس تأخرًا، وما بعده تأخر للمعلّق فقط', () => {
    expect(isOverdue('pending', '2026-11-07', '2026-11-07')).toBe(false);
    expect(isOverdue('pending', '2026-11-06', '2026-11-07')).toBe(true);
    expect(isOverdue('paid', '2026-11-06', '2026-11-07')).toBe(false);
    expect(isOverdue('awaiting_verification', '2026-11-06', '2026-11-07')).toBe(false);
  });
});
