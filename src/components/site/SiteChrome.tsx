import type { ComponentProps } from 'react';

import { Footer } from '@/components/site/Footer';
import { Navbar } from '@/components/site/Navbar';
import { PreviewBanner } from '@/components/site/PreviewBanner';
import { getSiteTexts } from '@/data/site/site-texts';
import { textsFor } from '@/lib/site-texts/resolve';

/**
 * الشريط والتذييل بنصوصهما المُدارة للصفحات التي لا تستعمل `MarketingShell` (الدخول والتسجيل وكن مدربًا).
 * الشريط مكوّن متصفح فيستقبل نصوصًا جاهزة لا دالة.
 */
export async function SiteNavbar(props: Omit<ComponentProps<typeof Navbar>, 'texts'>) {
  return (
    <>
      <PreviewBanner />
      <Navbar {...props} texts={textsFor(await getSiteTexts(), 'nav.')} />
    </>
  );
}

export async function SiteFooter(props: Omit<ComponentProps<typeof Footer>, 't'>) {
  return <Footer {...props} t={await getSiteTexts()} />;
}
