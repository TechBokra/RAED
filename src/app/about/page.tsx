import { Users } from 'lucide-react';
import type { Metadata } from 'next';

import { AdSlot } from '@/components/ads/AdSlot';
import { ExpansionSection } from '@/components/ExpansionSection';
import { FoundationsSection } from '@/components/FoundationsSection';
import { PageHero } from '@/components/marketing/PageHero';
import { MarketingShell } from '@/components/MarketingShell';
import { QualityAndCoachesSection } from '@/components/QualityAndCoachesSection';

export const metadata: Metadata = {
  title: 'عن رائد | رؤيتنا وقيمنا وجودة المدربين',
  description: 'رؤية رائد ورسالته وقيمه، وكيف نضمن جودة المحتوى واختيار المدربين ومتابعة الأطفال.',
};

export const revalidate = 300;

export default function AboutPage() {
  return (
    <MarketingShell>
      <PageHero
        slot="heroAbout"
        icon={<Users aria-hidden="true" />}
        eyebrow="عن رائد"
        title="من نحن وكيف نعمل"
        lead="رؤيتنا ورسالتنا وقيمنا، ومعايير الجودة التي نلتزم بها في المحتوى والمدربين."
      />
      <FoundationsSection />
      <AdSlot page="about" />
      <QualityAndCoachesSection />
      <ExpansionSection />
    </MarketingShell>
  );
}
