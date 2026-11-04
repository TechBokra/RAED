import { describe, expect, it } from 'vitest';

import { getOfferingsBundle, missingOfferings, parseOfferingsBundle } from './offerings-bundle';

describe('حزمة الورش والاستشارات', () => {
  const bundle = getOfferingsBundle();

  it('77 عنصرًا: 72 ورشة و5 خدمات استشارية', () => {
    expect(bundle).toHaveLength(77);
    expect(bundle.filter((o) => o.kind === 'workshop')).toHaveLength(72);
    expect(bundle.filter((o) => o.kind === 'consultation')).toHaveLength(5);
  });

  it('slug فريد وترتيب العرض متصل', () => {
    expect(new Set(bundle.map((o) => o.slug)).size).toBe(bundle.length);
    expect(bundle.map((o) => o.sortOrder)).toEqual(bundle.map((_, i) => i + 1));
  });

  it('الورش لها فئة عمرية صحيحة والاستشارات بلا فئة', () => {
    for (const o of bundle) {
      if (o.kind === 'workshop') {
        expect(o.ageMin).not.toBeNull();
        expect(o.ageMin as number).toBeLessThanOrEqual(o.ageMax as number);
      } else {
        expect(o.ageMin).toBeNull();
        expect(o.ageMax).toBeNull();
      }
    }
  });

  it('لكل عنصر هدف أو وصف ومصدر من ملفات المشروع', () => {
    for (const o of bundle) {
      expect(Boolean(o.goal ?? o.description)).toBe(true);
      expect(o.source.length).toBeGreaterThan(5);
    }
  });

  it('ورش وثائق المجالات: 12 لكل مجال من المجالات الخمسة', () => {
    for (const d of ['psychological', 'social', 'religious', 'personal', 'health']) {
      const n = bundle.filter((o) => o.domain === d && o.source.includes('الورش التدريبية')).length;
      expect(n).toBe(12);
    }
  });

  it('missingOfferings يعيد الناقص فقط', () => {
    const have = new Set(bundle.slice(0, 10).map((o) => o.slug));
    expect(missingOfferings(bundle, have)).toHaveLength(67);
    expect(missingOfferings(bundle, new Set(bundle.map((o) => o.slug)))).toHaveLength(0);
  });

  it('يرفض حزمة فاسدة', () => {
    expect(() => parseOfferingsBundle({ items: [{ slug: 'x' }] })).toThrow();
    expect(() => parseOfferingsBundle({ items: [] })).toThrow();
  });
});
