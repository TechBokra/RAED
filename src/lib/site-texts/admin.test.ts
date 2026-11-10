import { describe, expect, it } from 'vitest';

import {
  PAGE_PATHS,
  pageGroupById,
  pageGroups,
  saveSiteTextSchema,
  sectionsOf,
  siteTextVersionSchema,
} from './admin';
import { TEXT_SLOTS } from './slots';

describe('مجموعات صفحات نصوص الموقع', () => {
  it('لكل صفحة في السجل مسار معاينة معروف يبدأ بشرطة', () => {
    for (const s of TEXT_SLOTS) {
      expect(PAGE_PATHS[s.page], s.page).toBeDefined();
      expect(PAGE_PATHS[s.page]).toMatch(/^\//);
    }
  });

  it('المجموعات تغطي كل المواضع مرة واحدة بلا تكرار', () => {
    const keys = pageGroups().flatMap((g) => g.slots.map((s) => s.key));
    expect(keys.length).toBe(TEXT_SLOTS.length);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('الأقسام تحفظ الترتيب وتغطي مواضع المجموعة', () => {
    const g = pageGroupById('home');
    expect(g).toBeDefined();
    if (!g) return;
    expect(sectionsOf(g).flatMap((x) => x.slots)).toEqual([...g.slots]);
    expect(pageGroupById('لا-توجد')).toBeUndefined();
  });

  it('الوثائق القانونية موسومة قانونية والتسويقية لا', () => {
    expect(pageGroupById('privacy')?.legal).toBe(true);
    expect(pageGroupById('home')?.legal).toBe(false);
  });

  it('مخطط الحفظ يقبل موضعًا معروفًا ويرفض المجهول', () => {
    const key = TEXT_SLOTS[0]?.key ?? '';
    expect(saveSiteTextSchema.safeParse({ key, value: 'س', active: true }).success).toBe(true);
    expect(saveSiteTextSchema.safeParse({ key: 'x.y', value: 'س', active: true }).success).toBe(
      false,
    );
  });

  it('مخطط الاسترجاع يحوّل رقم النسخة ويرفض غير الموجب', () => {
    const key = TEXT_SLOTS[0]?.key ?? '';
    expect(siteTextVersionSchema.parse({ key, versionId: '7' }).versionId).toBe(7);
    expect(siteTextVersionSchema.safeParse({ key, versionId: '0' }).success).toBe(false);
  });
});
