import { z } from 'zod';

import { slotByKey, TEXT_SLOTS, type TextSlot } from './slots';

/** الصفحة العامة التي يظهر فيها نص كل مجموعة (لزر «معاينة»). */
export const PAGE_PATHS: Readonly<Record<string, string>> = {
  home: '/',
  about: '/about',
  pillars: '/pillars',
  pricing: '/pricing',
  workshops: '/workshops',
  faq: '/faq',
  trainers: '/trainers',
  assessment: '/assessment',
  how: '/how-it-works',
  trainer: '/become-a-trainer',
  foundations: '/about',
  quality: '/about',
  expansion: '/about',
  'pillars-detail': '/pillars',
  dual: '/how-it-works',
  journey: '/assessment',
  nav: '/',
  footer: '/',
  privacy: '/privacy',
  terms: '/terms',
  refund: '/refund',
  'child-protection': '/child-protection',
};

export type PageGroup = {
  page: string;
  label: string;
  path: string;
  legal: boolean;
  slots: readonly TextSlot[];
};

/** المواضع مجمَّعة بصفحتها بترتيب ظهورها في السجل. */
export function pageGroups(): PageGroup[] {
  const map = new Map<string, PageGroup>();
  for (const s of TEXT_SLOTS) {
    const g = map.get(s.page);
    if (g) (g.slots as TextSlot[]).push(s);
    else
      map.set(s.page, {
        page: s.page,
        label: s.pageLabel,
        path: PAGE_PATHS[s.page] ?? '/',
        legal: s.legal,
        slots: [s],
      });
  }
  return [...map.values()];
}

export const pageGroupById = (page: string): PageGroup | undefined =>
  pageGroups().find((g) => g.page === page);

/** مواضع الصفحة مجمَّعة بأقسامها بترتيب الظهور. */
export function sectionsOf(group: PageGroup): Array<{ section: string; slots: TextSlot[] }> {
  const out: Array<{ section: string; slots: TextSlot[] }> = [];
  for (const s of group.slots) {
    const last = out[out.length - 1];
    if (last && last.section === s.section) last.slots.push(s);
    else out.push({ section: s.section, slots: [s] });
  }
  return out;
}

export const saveSiteTextSchema = z.object({
  key: z
    .string()
    .min(1, 'الموضع مطلوب')
    .refine((k) => slotByKey(k) !== undefined, 'موضع غير معروف'),
  value: z.string(),
  active: z.boolean(),
});

export const siteTextVersionSchema = z.object({
  key: z
    .string()
    .min(1, 'الموضع مطلوب')
    .refine((k) => slotByKey(k) !== undefined, 'موضع غير معروف'),
  versionId: z.coerce
    .number('النسخة غير صالحة')
    .int('النسخة غير صالحة')
    .positive('النسخة غير صالحة'),
});

export const previewPageSchema = z.object({
  page: z.string().refine((p) => p in PAGE_PATHS, 'صفحة غير معروفة'),
});
