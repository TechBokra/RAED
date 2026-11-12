import './globals.css';

import type { Metadata, Viewport } from 'next';

import { resolveSiteUrl } from '@/lib/site/public-url';
import { jsonLdScript, organizationJsonLd, seoBaseUrl } from '@/lib/site/seo';

const siteUrl = resolveSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
// بيانات المؤسسة المنظَّمة للبحث: لا تُكتب إلا مع فتح الفهرسة (SEO_INDEXING=on).
const indexingBase = seoBaseUrl(process.env.NEXT_PUBLIC_SITE_URL, process.env.SEO_INDEXING);

export const metadata: Metadata = {
  // بلا metadataBase يُبنى رابط صورة المشاركة نسبيًا فلا يعمل؛ نُضيفه فقط حين يكون العنوان صالحًا.
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: 'رائد | منهجية رائد للتدريب والتنمية — بناء جيل واعٍ، قوي، ومُلهم',
  description:
    'منظومة تربوية متكاملة للتنمية الشاملة والمتوازنة للأطفال والمراهقين في العالم العربي.',
  // بلا عنوان ووصف هنا عمدًا: كل صفحة تعرّف عنوانها، والمشاركة تعود إليه بدل أن ترث عنوان الرئيسية.
  openGraph: { type: 'website', siteName: 'رائد', locale: 'ar_EG' },
};

export const viewport: Viewport = { themeColor: '#0f3d2e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-raed-cream text-raed-green antialiased selection:bg-raed-orange selection:text-raed-green">
        {indexingBase ? (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLdScript(organizationJsonLd(indexingBase)) }}
          />
        ) : null}
        {children}
      </body>
    </html>
  );
}
