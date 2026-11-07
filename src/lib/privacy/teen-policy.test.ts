import { describe, expect, it } from 'vitest';

import {
  DEFAULT_TEEN_PRIVACY,
  parseTeenPrivacyConfig,
  teenNoticeForGuardian,
  teenNoticeForTeen,
  teenPrivacyApplies,
  teenPrivacyFormSchema,
} from './teen-policy';

describe('parseTeenPrivacyConfig', () => {
  it('يقرأ قيمة سليمة', () => {
    expect(parseTeenPrivacyConfig({ enabled: false, fromAge: 15, domains: ['social'] })).toEqual({
      enabled: false,
      fromAge: 15,
      domains: ['social'],
    });
  });

  it('أي تلف يرجع للافتراضي المفعّل', () => {
    expect(parseTeenPrivacyConfig(null)).toEqual(DEFAULT_TEEN_PRIVACY);
    expect(parseTeenPrivacyConfig({ enabled: 'yes', fromAge: 13, domains: [] })).toEqual(
      DEFAULT_TEEN_PRIVACY,
    );
    expect(parseTeenPrivacyConfig({ enabled: true, fromAge: 9, domains: [] })).toEqual(
      DEFAULT_TEEN_PRIVACY,
    );
    expect(parseTeenPrivacyConfig({ enabled: true, fromAge: 13, domains: ['x'] })).toEqual(
      DEFAULT_TEEN_PRIVACY,
    );
  });

  it('الافتراضي: مفعّل من 13 للنفسي والاجتماعي والديني', () => {
    expect(DEFAULT_TEEN_PRIVACY).toEqual({
      enabled: true,
      fromAge: 13,
      domains: ['psychological', 'social', 'religious'],
    });
  });
});

describe('teenPrivacyFormSchema', () => {
  it('يقبل الحدود 10 و18 ويرفض خارجها والكسور', () => {
    const base = { enabled: 'true', domains: ['social'] };
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '10' }).success).toBe(true);
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '18' }).success).toBe(true);
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '9' }).success).toBe(false);
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '19' }).success).toBe(false);
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '13.5' }).success).toBe(false);
    expect(teenPrivacyFormSchema.safeParse({ ...base, fromAge: '' }).success).toBe(false);
  });

  it('يرفض مجالًا غير معروف ويحوّل التفعيل لمنطقي', () => {
    expect(
      teenPrivacyFormSchema.safeParse({ enabled: 'true', fromAge: '13', domains: ['secret'] })
        .success,
    ).toBe(false);
    const ok = teenPrivacyFormSchema.parse({ enabled: 'false', fromAge: '13', domains: [] });
    expect(ok.enabled).toBe(false);
  });
});

describe('teenPrivacyApplies', () => {
  const cfg = { enabled: true, fromAge: 13, domains: ['social' as const] };
  it('تنطبق من الحد العمري فما فوق فقط', () => {
    expect(teenPrivacyApplies(cfg, 12)).toBe(false);
    expect(teenPrivacyApplies(cfg, 13)).toBe(true);
    expect(teenPrivacyApplies(cfg, null)).toBe(false);
  });
  it('لا تنطبق إذا أُوقفت أو لا مجالات', () => {
    expect(teenPrivacyApplies({ ...cfg, enabled: false }, 15)).toBe(false);
    expect(teenPrivacyApplies({ ...cfg, domains: [] }, 15)).toBe(false);
  });
});

describe('النصوص', () => {
  it('نص المراهق يسمّي المجالات ويذكر استثناء السلامة', () => {
    const n = teenNoticeForTeen(DEFAULT_TEEN_PRIVACY);
    expect(n.hidden[0]).toContain('نفسي');
    expect(n.hidden[0]).toContain('اجتماعي');
    expect(n.hidden[0]).toContain('ديني');
    expect(n.safety).toContain('سلامتك');
  });

  it('نص المراهق بلا سطر محجوب إذا أُوقفت الميزة', () => {
    expect(teenNoticeForTeen({ ...DEFAULT_TEEN_PRIVACY, enabled: false }).hidden).toEqual([]);
  });

  it('نص ولي الأمر يذكر العمر ولا يعد بإبلاغ في الخطر', () => {
    const t = teenNoticeForGuardian(DEFAULT_TEEN_PRIVACY);
    expect(t).toContain('13');
    expect(t).not.toContain('سنبلغكم');
  });
});
