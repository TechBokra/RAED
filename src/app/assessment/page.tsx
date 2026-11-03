import type { Metadata } from 'next';

import { AssessmentJourneySection } from '@/components/AssessmentJourneySection';
import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';

export const metadata: Metadata = {
  title: 'رحلة التقييم المبدئي | رائد',
  description: 'كيف نتعرّف على طفلك قبل بدء الجلسات، وجرّب نموذجًا مصغرًا من أسئلة التقييم.',
};

export default function AssessmentPage() {
  return (
    <MarketingShell>
      <PageHero
        eyebrow="البداية"
        title="نتعرّف على طفلك أولًا"
        lead="تقييم مبدئي من ثلاث زوايا يسبق الجلسات، حتى يناسب المسار طبيعة كل طفل."
      />
      <AssessmentJourneySection />
    </MarketingShell>
  );
}
