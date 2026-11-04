import { describe, expect, it } from 'vitest';

import {
  defaultSiteSections,
  hiddenNavHrefs,
  parseSiteSections,
  SITE_SECTIONS,
  SITE_SECTIONS_KEY,
} from './sections';

describe('أقسام الموقع', () => {
  it('الإعلانات مغلقة افتراضيًا وكل ما عداها مفتوح', () => {
    const d = defaultSiteSections();
    expect(d['ads.enabled']).toBe(false);
    expect(SITE_SECTIONS.filter((s) => s.key !== 'ads.enabled').every((s) => d[s.key])).toBe(true);
  });
  it('يقرأ القيم المنطقية المعروفة فقط', () => {
    const s = parseSiteSections([
      {
        key: SITE_SECTIONS_KEY,
        value: { 'page.faq': false, 'ads.enabled': 'yes', unknown: false },
      },
    ]);
    expect(s['page.faq']).toBe(false);
    expect(s['ads.enabled']).toBe(false);
    expect(s['page.workshops']).toBe(true);
  });
  it('قيمة فاسدة = الافتراضي', () => {
    expect(parseSiteSections([{ key: SITE_SECTIONS_KEY, value: 7 }])).toEqual(
      defaultSiteSections(),
    );
  });
  it('يخفي من القائمة روابط الصفحات الموقوفة فقط', () => {
    const s = { ...defaultSiteSections(), 'page.workshops': false };
    expect(hiddenNavHrefs(s)).toEqual(['/workshops']);
    expect(hiddenNavHrefs(defaultSiteSections())).toEqual([]);
  });
});
