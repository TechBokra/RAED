import { AssessmentJourneySection } from '@/components/AssessmentJourneySection';
import { DualInteractionSection } from '@/components/DualInteractionSection';
import { ExpansionSection } from '@/components/ExpansionSection';
import { Footer } from '@/components/Footer';
import { FoundationsSection } from '@/components/FoundationsSection';
import { HeroSection } from '@/components/HeroSection';
import { Navbar } from '@/components/Navbar';
import { PillarsSection } from '@/components/PillarsSection';
import { QualityAndCoachesSection } from '@/components/QualityAndCoachesSection';
import { getSupportEmail } from '@/lib/support';

export default function HomePage() {
  const supportEmail = getSupportEmail();

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5] text-[#0f3d2e]">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <FoundationsSection />
        <PillarsSection />
        <AssessmentJourneySection />
        <DualInteractionSection />
        <QualityAndCoachesSection />
        <ExpansionSection />
      </main>
      <Footer supportEmail={supportEmail} />
    </div>
  );
}
