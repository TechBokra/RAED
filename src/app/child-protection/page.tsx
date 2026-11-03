import type { Metadata } from 'next';

import { LegalDocument } from '@/components/legal/LegalDocument';
import { getPlatformSettings } from '@/data/platform-settings';
import { LEGAL_DOCS } from '@/lib/legal';

const doc = LEGAL_DOCS['child-protection'];

export const metadata: Metadata = {
  title: `${doc.title} | رائد`,
  description: doc.summary,
};

export const dynamic = 'force-dynamic';

export default async function Page() {
  return <LegalDocument slug="child-protection" settings={await getPlatformSettings()} />;
}
