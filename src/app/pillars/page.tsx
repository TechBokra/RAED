import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';

import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { PillarsSection } from '@/components/PillarsSection';

export const metadata: Metadata = {
  title: 'المحاور الخمسة للتنمية | رائد',
  description:
    'المحاور الخمسة التي تبني عليها رائد شخصية الطفل: النفسي والاجتماعي والشخصي والديني والصحي.',
};

export const revalidate = 300;

export default function PillarsPage() {
  return (
    <MarketingShell adPage="pillars">
      <PageHero
        slot="heroPillars"
        icon={<Sparkles aria-hidden="true" />}
        eyebrow="المحاور"
        title="خمسة محاور لشخصية متوازنة"
        lead="اختر أي محور لتتعرف على مهاراته، وكيف تُدرَّب في الجلسة، ومثال على التحدي اليومي."
      />
      <PillarsSection />
    </MarketingShell>
  );
}
