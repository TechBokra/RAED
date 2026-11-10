import { Users } from 'lucide-react';
import type { Metadata } from 'next';

import { AdSlot } from '@/components/ads/AdSlot';
import { ExpansionSection } from '@/components/ExpansionSection';
import { FoundationsSection } from '@/components/FoundationsSection';
import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { QualityAndCoachesSection } from '@/components/QualityAndCoachesSection';
import { getSiteTexts } from '@/data/site-texts';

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
