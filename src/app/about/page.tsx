import { Users } from 'lucide-react';
import type { Metadata } from 'next';

import { AdSlot } from '@/components/ads/AdSlot';
import { ExpansionSection } from '@/components/marketing/ExpansionSection';
import { FoundationsSection } from '@/components/marketing/FoundationsSection';
import { PageHero } from '@/components/marketing/PageHero';
import { QualityAndCoachesSection } from '@/components/marketing/QualityAndCoachesSection';
import { MarketingShell } from '@/components/site/MarketingShell';
import { getSiteTexts } from '@/data/site/site-texts';

export const metadata: Metadata = {
  title: 'عن رائد | رؤيتنا وقيمنا وجودة المدربين',
  description: 'رؤية رائد ورسالته وقيمه، وكيف نضمن جودة المحتوى واختيار المدربين ومتابعة الأطفال.',
};

export const revalidate = 300;

export default async function AboutPage() {
  const t = await getSiteTexts();
  return (
    <MarketingShell>
      <PageHero
        slot="heroAbout"
        icon={<Users aria-hidden="true" />}
        eyebrow={t('about.hero.eyebrow')}
        title={t('about.hero.title')}
        lead={t('about.hero.lead')}
      />
      <FoundationsSection t={t} />
      <AdSlot page="about" />
      <QualityAndCoachesSection t={t} />
      <ExpansionSection t={t} />
    </MarketingShell>
  );
}
