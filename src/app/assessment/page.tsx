import type { Metadata } from 'next';

import { AssessmentJourneySection } from '@/components/marketing/AssessmentJourneySection';
import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/site/MarketingShell';
import { getSiteTexts } from '@/data/site/site-texts';
import { textsFor } from '@/lib/site-texts/resolve';

export const metadata: Metadata = {
  title: 'رحلة التقييم المبدئي | رائد',
  description: 'كيف نتعرّف على طفلك قبل بدء الجلسات، وجرّب نموذجًا مصغرًا من أسئلة التقييم.',
};

export default async function AssessmentPage() {
  const t = await getSiteTexts();
  return (
    <MarketingShell>
      <PageHero
        eyebrow={t('assessment.hero.eyebrow')}
        title={t('assessment.hero.title')}
        lead={t('assessment.hero.lead')}
      />
      <AssessmentJourneySection texts={textsFor(t, 'journey.')} />
    </MarketingShell>
  );
}
