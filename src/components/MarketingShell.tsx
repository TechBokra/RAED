import type { ReactNode } from 'react';

import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { getPublicWhatsapp } from '@/data/site-contact';
import { getSiteImages } from '@/data/site-images';
import { getSiteSections } from '@/data/site-sections';
import { transformedImageUrl } from '@/lib/cloudinary-url';
import { hiddenNavHrefs } from '@/lib/site/sections';
import { getSupportEmail } from '@/lib/support';

/**
 * إطار الصفحات العامة: شريط التنقل + المحتوى + التذييل.
 * يقرأ من لوحة التحكم: الشعار، والصفحات الموقوفة (تختفي روابطها)، وخانتي الإعلان إن حُدِّدت `adPage`.
 */
export async function MarketingShell({ children }: { children: ReactNode }) {
  const [images, sections, whatsapp] = await Promise.all([
    getSiteImages(),
    getSiteSections(),
    getPublicWhatsapp(),
  ]);
  const hidden = hiddenNavHrefs(sections);
  const logoUrl = images.logo
    ? transformedImageUrl(images.logo.url, { width: 240, fit: 'contain', trim: true })
    : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar logoUrl={logoUrl} hiddenHrefs={hidden} />
      <main className="flex-1">{children}</main>
      <Footer supportEmail={getSupportEmail()} whatsapp={whatsapp} hiddenHrefs={hidden} />
    </div>
  );
}
