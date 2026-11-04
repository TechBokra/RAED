import { describe, expect, it } from 'vitest';

import {
  getImageSlot,
  parseSiteImages,
  SITE_IMAGE_SLOTS,
  SITE_IMAGES_KEY,
  withSiteImage,
} from './image-slots';

describe('سجلّ مساحات الصور', () => {
  it('المفاتيح فريدة، وكل مساحة fill لها نسبة', () => {
    const keys = SITE_IMAGE_SLOTS.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of SITE_IMAGE_SLOTS) {
      if (s.fit === 'fill') expect('ratio' in s && /^\d+:\d+$/.test(s.ratio)).toBe(true);
    }
  });
  it('يجد مساحة بمفتاحها ويرجع undefined لغير المعروف', () => {
    expect(getImageSlot('homeHero')?.label).toBeTruthy();
    expect(getImageSlot('nope')).toBeUndefined();
  });
});

describe('parseSiteImages', () => {
  const url = 'https://res.cloudinary.com/c/image/upload/v1/raed/site/a.jpg';
  it('يقرأ المساحات المعروفة فقط ويتجاهل الفاسد والمجهول', () => {
    const out = parseSiteImages([
      {
        key: SITE_IMAGES_KEY,
        value: {
          homeHero: { url, alt: 'جلسة تدريب' },
          pillarHealth: { url: 'ليس رابطًا', alt: 'x' },
          unknownSlot: { url, alt: 'x' },
        },
      },
    ]);
    expect(out).toEqual({ homeHero: { url, alt: 'جلسة تدريب' } });
  });
  it('قيمة فاسدة أو غائبة = لا صور', () => {
    expect(parseSiteImages([])).toEqual({});
    expect(parseSiteImages([{ key: SITE_IMAGES_KEY, value: 'x' }])).toEqual({});
  });
});

describe('withSiteImage', () => {
  it('يضيف ويزيل دون تعديل الأصل', () => {
    const base = { homeHero: { url: 'https://a.test/x.jpg', alt: '' } };
    const added = withSiteImage(base, 'homeCta', { url: 'https://a.test/y.jpg', alt: 'ي' });
    expect(Object.keys(added)).toEqual(['homeHero', 'homeCta']);
    expect(Object.keys(base)).toEqual(['homeHero']);
    expect(withSiteImage(added, 'homeHero', null)).toEqual({
      homeCta: { url: 'https://a.test/y.jpg', alt: 'ي' },
    });
  });
});
