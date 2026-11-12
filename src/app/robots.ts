import type { MetadataRoute } from 'next';

import { PRIVATE_PATH_PREFIXES, seoBaseUrl } from '@/lib/site/seo';

export default function robots(): MetadataRoute.Robots {
  const base = seoBaseUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.SEO_INDEXING);
  if (!base) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/', disallow: [...PRIVATE_PATH_PREFIXES] },
    sitemap: `${base}/sitemap.xml`,
  };
}
