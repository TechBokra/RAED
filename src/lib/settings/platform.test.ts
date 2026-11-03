import { describe, expect, it } from 'vitest';

import {
  CONTACT_KEY,
  days,
  DEFAULT_POLICY,
  months,
  parsePlatformSettings,
  platformSettingsFormSchema,
  POLICY_KEY,
  policyTokens,
  years,
} from '@/lib/settings/platform';

describe('parsePlatformSettings', () => {
  it('بلا صفوف: الافتراضي المثالي وبلا واتساب', () => {
    expect(parsePlatformSettings([])).toEqual({ whatsapp: null, ...DEFAULT_POLICY });
  });

  it('يقرأ الواتساب والسياسة المخزّنة', () => {
    const s = parsePlatformSettings([
      { key: CONTACT_KEY, value: '00201111606577' },
      { key: POLICY_KEY, value: { ...DEFAULT_POLICY, refundFullDays: 14 } },
    ]);
    expect(s.whatsapp).toBe('201111606577');
    expect(s.refundFullDays).toBe(14);
  });

  it('قيمة فاسدة أو ناقصة ترجع للافتراضي لا تكسر الصفحة', () => {
    const s = parsePlatformSettings([
      { key: POLICY_KEY, value: { refundFullDays: 'x' } },
      { key: CONTACT_KEY, value: 123 },
    ]);
    expect(s).toEqual({ whatsapp: null, ...DEFAULT_POLICY });
  });
});

describe('platformSettingsFormSchema', () => {
  const base = {
    whatsapp: '01111606577',
    refundFullDays: '7',
    refundProcessingDays: '7',
    retentionAccountMonths: '12',
    retentionFinancialYears: '5',
    retentionApplicantMonths: '12',
    noShowCounts: 'true',
  };

  it('يطبّع الواتساب ويحوّل الأرقام', () => {
    const r = platformSettingsFormSchema.safeParse(base);
    expect(r.success && r.data.whatsapp).toBe('201111606577');
    expect(r.success && r.data.refundFullDays).toBe(7);
    expect(r.success && r.data.noShowCounts).toBe(true);
  });

  it('واتساب فارغ مسموح (يُخفى)، وغير الصالح مرفوض', () => {
    expect(platformSettingsFormSchema.safeParse({ ...base, whatsapp: '' }).success).toBe(true);
    expect(platformSettingsFormSchema.safeParse({ ...base, whatsapp: '12' }).success).toBe(false);
  });

  it('يرفض القيم خارج الحدود', () => {
    expect(platformSettingsFormSchema.safeParse({ ...base, refundFullDays: '99' }).success).toBe(
      false,
    );
    expect(
      platformSettingsFormSchema.safeParse({ ...base, retentionFinancialYears: '0' }).success,
    ).toBe(false);
  });
});

describe('نصوص المدد', () => {
  it('مفرد ومثنى وجمع', () => {
    expect(days(1)).toBe('يوم واحد');
    expect(days(2)).toBe('يومين');
    expect(days(7)).toContain('أيام');
    expect(days(14)).toContain('يومًا');
    expect(months(12)).toContain('شهرًا');
    expect(years(5)).toContain('سنوات');
  });

  it('الرموز تغطي كل ما تستعمله المستندات', () => {
    expect(Object.keys(policyTokens(DEFAULT_POLICY)).sort()).toEqual(
      [
        'noShowRule',
        'refundFullDays',
        'refundProcessingDays',
        'retentionAccount',
        'retentionApplicant',
        'retentionFinancial',
      ].sort(),
    );
  });
});
