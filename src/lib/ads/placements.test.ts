import { describe, expect, it } from 'vitest';

import {
  AD_PLACEMENTS,
  adFormSchema,
  adIsInternal,
  adStatus,
  cleanPlacements,
  isAdPlacement,
  placementPageLabel,
} from './placements';

const NOW = new Date('2026-11-10T10:00:00Z');
const base = {
  title: 'عرض الإطلاق',
  advertiserName: '',
  imageUrl: 'https://res.cloudinary.com/c/image/upload/v1/raed/ads/a.jpg',
  imageUrlMobile: '',
  linkUrl: '',
  placements: ['home:mid'],
  startsAt: '',
  endsAt: '',
};

describe('الخانات', () => {
  it('خانة واحدة داخل المحتوى لكل صفحة متعددة الأقسام، ولا خانة أول الصفحة أو آخرها', () => {
    expect(AD_PLACEMENTS.length).toBe(4);
    expect(AD_PLACEMENTS.every((p) => p.key.endsWith(':mid'))).toBe(true);
    expect(AD_PLACEMENTS.some((p) => /student|instructor|account|session/.test(p.key))).toBe(false);
  });
  it('يقبل المعروف فقط ويزيل المكرر', () => {
    expect(isAdPlacement('home:mid')).toBe(true);
    expect(isAdPlacement('home:top')).toBe(false);
    expect(isAdPlacement('faq:mid')).toBe(false);
    expect(cleanPlacements(['home:mid', 'home:mid', 'x:mid', 5])).toEqual(['home:mid']);
  });
  it('اسم الصفحة للتقارير', () => {
    expect(placementPageLabel('pricing:mid')).toBe('الباقات');
    expect(placementPageLabel('other')).toBeNull();
  });
});

describe('adStatus', () => {
  const t = (isActive: boolean, startsAt: string | null, endsAt: string | null) =>
    adStatus({ isActive, startsAt, endsAt }, NOW);
  it('موقوف ومجدول ومنتهٍ وظاهر', () => {
    expect(t(false, null, null)).toBe('paused');
    expect(t(true, '2026-11-11T00:00:00Z', null)).toBe('scheduled');
    expect(t(true, null, '2026-11-10T10:00:00Z')).toBe('ended');
    expect(t(true, '2026-11-01T00:00:00Z', '2026-12-01T00:00:00Z')).toBe('live');
    expect(t(true, null, null)).toBe('live');
  });
  it('تاريخ فاسد = بلا حد (لا يخفي الإعلان بصمت)', () => {
    expect(t(true, 'ليس تاريخًا', null)).toBe('live');
  });
});

describe('adIsInternal', () => {
  it('بلا رابط أو مسار داخلي = داخلي، وhttps = خارجي', () => {
    expect(adIsInternal(null)).toBe(true);
    expect(adIsInternal('/pricing')).toBe(true);
    expect(adIsInternal('https://example.test')).toBe(false);
  });
});

describe('adFormSchema', () => {
  it('يقبل إعلانًا سليمًا ويحوّل الفارغ إلى null', () => {
    const r = adFormSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.advertiserName).toBeNull();
      expect(r.data.linkUrl).toBeNull();
      expect(r.data.startsAt).toBeNull();
    }
  });
  it('يرفض روابط javascript وhttp والبروتوكول النسبي', () => {
    for (const linkUrl of [
      'javascript:alert(1)',
      'http://a.test',
      '//evil.test/x',
      'ftp://a.test',
    ]) {
      expect(adFormSchema.safeParse({ ...base, linkUrl }).success).toBe(false);
    }
    expect(adFormSchema.safeParse({ ...base, linkUrl: 'https://a.test/x?y=1' }).success).toBe(true);
    expect(adFormSchema.safeParse({ ...base, linkUrl: '/pricing' }).success).toBe(true);
  });
  it('يشترط مكانًا واحدًا على الأقل ويتجاهل المجهول', () => {
    expect(adFormSchema.safeParse({ ...base, placements: [] }).success).toBe(false);
    expect(adFormSchema.safeParse({ ...base, placements: ['nope:mid'] }).success).toBe(false);
  });
  it('تواريخ القاهرة تتحول إلى ISO والنهاية بعد البداية', () => {
    const ok = adFormSchema.safeParse({
      ...base,
      startsAt: '2026-11-10T09:00',
      endsAt: '2026-11-20T09:00',
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.startsAt).toBe('2026-11-10T07:00:00.000Z');
    expect(
      adFormSchema.safeParse({ ...base, startsAt: '2026-11-20T09:00', endsAt: '2026-11-10T09:00' })
        .success,
    ).toBe(false);
    expect(adFormSchema.safeParse({ ...base, startsAt: 'غدًا' }).success).toBe(false);
  });
});
