import { getSupportEmail } from '@/lib/support';
import { Navbar } from '@/components/Navbar';
import { HeroSection } from '@/components/HeroSection';
import { FoundationsSection } from '@/components/FoundationsSection';
import { PillarsSection } from '@/components/PillarsSection';
import { AssessmentJourneySection } from '@/components/AssessmentJourneySection';
import { DualInteractionSection } from '@/components/DualInteractionSection';
import { QualityAndCoachesSection } from '@/components/QualityAndCoachesSection';
import { ExpansionSection } from '@/components/ExpansionSection';
import { Footer } from '@/components/Footer';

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
