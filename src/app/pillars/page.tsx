import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';

import { PageHero } from '@/components/marketing/PageHero';
import { PillarsSection } from '@/components/marketing/PillarsSection';
import { MarketingShell } from '@/components/site/MarketingShell';
import { getSiteTexts } from '@/data/site/site-texts';
import { textsFor } from '@/lib/site-texts/resolve';

export const metadata: Metadata = {
  title: 'المحاور الخمسة للتنمية | رائد',
  description:
    'المحاور الخمسة التي تبني عليها رائد شخصية الطفل: النفسي والاجتماعي والشخصي والديني والصحي.',
};

export const revalidate = 300;

export default async function PillarsPage() {
  const t = await getSiteTexts();
  return (
    <MarketingShell>
      <PageHero
        slot="heroPillars"
        icon={<Sparkles aria-hidden="true" />}
        eyebrow={t('pillars.hero.eyebrow')}
        title={t('pillars.hero.title')}
        lead={t('pillars.hero.lead')}
      />
      <PillarsSection texts={textsFor(t, 'pillars-detail.')} />
    </MarketingShell>
  );
}
