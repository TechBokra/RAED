import { PROTECTED_PATH_PREFIXES } from '@/lib/auth/roles';
import { resolveSiteUrl } from '@/lib/site/public-url';
import type { SiteSections } from '@/lib/site/sections';

/**
 * أساس الظهور في محركات البحث (ADR 0021).
 *
 * **الفهرسة مقفولة افتراضيًا** (مبني ≠ مفتوح): لا تُفتح إلا بالمتغير `SEO_INDEXING=on` مع `NEXT_PUBLIC_SITE_URL`
 * صالح. السبب أن نطاق التجربة (vercel.app) قد يكون هو المضبوط في البيئة، فلا نريده في نتائج البحث قبل الدومين النهائي.
 */

/** عنوان الأساس للفهرسة، أو null = مقفولة. */
export function seoBaseUrl(
  siteUrl: string | undefined,
  indexing: string | undefined,
): string | null {
  return indexing === 'on' ? resolveSiteUrl(siteUrl) : null;
}

/** صفحات عامة مفهرسة. كل مسار هنا يجب أن يكون له page.tsx وألا يكون محميًا (يفرضه tests/seo.test.ts). */
export const PUBLIC_PAGES: ReadonlyArray<{
  path: string;
  priority: number;
  /** مفتاح قسم في «إدارة الموقع» يخفي الصفحة (تصير 404) فنُسقطها من الخريطة معه. */
  section?: 'page.faq' | 'page.workshops';
}> = [
  { path: '/', priority: 1 },
  { path: '/pricing', priority: 0.9 },
  { path: '/how-it-works', priority: 0.8 },
  { path: '/pillars', priority: 0.8 },
  { path: '/about', priority: 0.7 },
  { path: '/assessment', priority: 0.7 },
  { path: '/trainers', priority: 0.7 },
  { path: '/workshops', priority: 0.6, section: 'page.workshops' },
  { path: '/faq', priority: 0.6, section: 'page.faq' },
  { path: '/become-a-trainer', priority: 0.5 },
  { path: '/child-protection', priority: 0.5 },
  { path: '/privacy', priority: 0.3 },
  { path: '/terms', priority: 0.3 },
  { path: '/refund', priority: 0.3 },
];

/** مسارات لا يجوز أن يزحف إليها الزاحف: المحمية بالدور + المصادقة والواجهات والتحويلات. */
export const PRIVATE_PATH_PREFIXES: readonly string[] = [
  ...PROTECTED_PATH_PREFIXES,
  '/api',
  '/auth',
  '/go',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/notifications',
  '/session',
];

export interface SitemapEntry {
  url: string;
  priority: number;
}

/**
 * خريطة الموقع. لا `lastModified` عمدًا: لا مصدر حقيقي لتاريخ تعديل كل صفحة، وتاريخ مخترع أسوأ من غيابه.
 */
export function buildSitemapEntries(
  baseUrl: string,
  sections: Pick<SiteSections, 'page.faq' | 'page.workshops'>,
): SitemapEntry[] {
  return PUBLIC_PAGES.filter((p) => (p.section ? sections[p.section] : true)).map((p) => ({
    url: p.path === '/' ? baseUrl : `${baseUrl}${p.path}`,
    priority: p.priority,
  }));
}

/**
 * بيانات منظَّمة (JSON-LD) للمؤسسة والموقع، بما هو معلن فعلًا فقط: الاسم والعنوان والشعار.
 * لا هاتف ولا بريد ولا عنوان ولا حسابات اجتماعية حتى يعتمد المالك بياناته الحقيقية (قاعدة «لا تخترع بيانات»).
 * تظهر فقط حين تكون الفهرسة مفتوحة (`base` غير null).
 */
export function organizationJsonLd(base: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: 'رائد',
        url: base,
        logo: `${base}/icon.png`,
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        name: 'رائد',
        url: base,
        inLanguage: 'ar',
        publisher: { '@id': `${base}/#organization` },
      },
    ],
  };
}

/** يسلسل JSON-LD لوسم script بأمان: `<` يُهرَّب فلا يُغلق الوسم من داخل قيمة. */
export function jsonLdScript(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
