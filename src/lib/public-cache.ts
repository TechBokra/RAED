import 'server-only';

import { unstable_cache, updateTag } from 'next/cache';

import { log } from '@/lib/log';

/**
 * تخزين مؤقت لمحتوى الصفحات العامة (يُشارَك بين كل الزوار ويقلّل الاستعلامات والحمل).
 *
 * - كل مجموعة محتوى لها وسم؛ حفظ الإدارة يستدعي `invalidatePublic(tag)` فيظهر التغيير فورًا.
 * - ما سوى ذلك يتجدد تلقائيًا كل `PUBLIC_REVALIDATE_SECONDS` (يغطي نوافذ الإعلانات الزمنية).
 * - الخطأ **لا يُخزَّن**: المحمِّل يرمي عند الفشل، فتُخدَم القيمة الاحتياطية دون حفظها.
 */
export const PUBLIC_TAGS = {
  siteImages: 'public:site-images',
  siteSections: 'public:site-sections',
  faq: 'public:faq',
  plans: 'public:plans',
  offerings: 'public:offerings',
  ads: 'public:ads',
  contact: 'public:contact',
  settings: 'public:settings',
  trainers: 'public:trainers',
  siteTexts: 'public:site-texts',
} as const;

export type PublicTag = (typeof PUBLIC_TAGS)[keyof typeof PUBLIC_TAGS];

const PUBLIC_REVALIDATE_SECONDS = 300;

/** يغلّف محمِّلًا يرمي عند الفشل بتخزين مؤقت موسوم، ويرجع `fallback` عند الفشل. */
export function cachedPublic<T>(
  keyParts: readonly string[],
  tag: PublicTag,
  load: () => Promise<T>,
  fallback: T,
): () => Promise<T> {
  const cached = unstable_cache(load, [...keyParts], {
    tags: [tag],
    revalidate: PUBLIC_REVALIDATE_SECONDS,
  });
  return async () => {
    try {
      return await cached();
    } catch (error) {
      log.error('public cache load failed', { key: keyParts.join('/'), error });
      return fallback;
    }
  };
}

/** يُبطل مجموعات محتوى عام بعد حفظ من الإدارة (من Server Action فقط). */
export function invalidatePublic(...tags: PublicTag[]): void {
  for (const tag of tags) updateTag(tag);
}
