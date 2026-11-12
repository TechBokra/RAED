import type { ReactNode } from 'react';

import { Footer } from '@/components/site/Footer';
import { Navbar } from '@/components/site/Navbar';
import { PreviewBanner } from '@/components/site/PreviewBanner';
import { getPublicWhatsapp } from '@/data/site/site-contact';
import { getSiteImages } from '@/data/site/site-images';
import { getSiteSections } from '@/data/site/site-sections';
import { getSiteTexts } from '@/data/site/site-texts';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
import { hiddenNavHrefs } from '@/lib/site/sections';
import { textsFor } from '@/lib/site-texts/resolve';
import { getSupportEmail } from '@/lib/support';

/**
 * إطار الصفحات العامة: شريط التنقل + المحتوى + التذييل.
 * يقرأ من لوحة التحكم: الشعار، والصفحات الموقوفة (تختفي روابطها)، وخانتي الإعلان إن حُدِّدت `adPage`.
 */
export async function MarketingShell({ children }: { children: ReactNode }) {
  const [images, sections, whatsapp, t] = await Promise.all([
    getSiteImages(),
    getSiteSections(),
    getPublicWhatsapp(),
    getSiteTexts(),
  ]);
  const hidden = hiddenNavHrefs(sections);
  const logoUrl = images.logo
    ? transformedImageUrl(images.logo.url, { width: 240, fit: 'contain', trim: true })
    : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <PreviewBanner />
      <Navbar texts={textsFor(t, 'nav.')} logoUrl={logoUrl} hiddenHrefs={hidden} />
      <main className="flex-1">{children}</main>
      <Footer t={t} supportEmail={getSupportEmail()} whatsapp={whatsapp} hiddenHrefs={hidden} />
    </div>
  );
}
