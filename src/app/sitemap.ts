import type { MetadataRoute } from 'next';

import { getSiteSections } from '@/data/site/site-sections';
import { buildSitemapEntries, seoBaseUrl } from '@/lib/site/seo';

// الأقسام تُقرأ من القاعدة (مخزَّنة بوسم): تحديث الإدارة لها يصل الخريطة خلال دقائق.
export const revalidate = 300;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = seoBaseUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.SEO_INDEXING);
  if (!base) return [];
  return buildSitemapEntries(base, await getSiteSections());
}
