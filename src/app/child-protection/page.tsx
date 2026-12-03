import type { Metadata } from 'next';

import { LegalDocument } from '@/components/legal/LegalDocument';
import { getPlatformSettings } from '@/data/site/platform-settings';
import { getSiteTextOverrides } from '@/data/site/site-texts';
import { LEGAL_DOCS } from '@/lib/legal';

const doc = LEGAL_DOCS['child-protection'];

export const metadata: Metadata = {
  title: `${doc.title} | رائد`,
  description: doc.summary,
  robots: { index: false },
};

// صفحة ساكنة تُجدَّد كل خمس دقائق وفورًا عند حفظ الإعدادات (وسم settings في lib/public-cache.ts).
export const revalidate = 300;

export default async function Page() {
  return (
    <LegalDocument
      slug="child-protection"
      settings={await getPlatformSettings()}
      overrides={await getSiteTextOverrides()}
    />
  );
}
