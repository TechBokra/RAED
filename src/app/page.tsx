import { HeroSection } from '@/components/HeroSection';
import { HomeFinalCta } from '@/components/marketing/HomeFinalCta';
import { HomeJourney } from '@/components/marketing/HomeJourney';
import { HomePillars } from '@/components/marketing/HomePillars';
import { HomePlansTeaser } from '@/components/marketing/HomePlansTeaser';
import { MarketingShell } from '@/components/MarketingShell';
import { getPublicPlans } from '@/data/public-plans';
import { getSiteSections } from '@/data/site-sections';

// معاينة الأسعار والأقسام من القاعدة وقت الطلب.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [plans, sections] = await Promise.all([getPublicPlans(), getSiteSections()]);

  return (
    <MarketingShell adPage="home">
      <HeroSection />
      {sections['home.journey'] ? <HomeJourney /> : null}
      {sections['home.pillars'] ? <HomePillars /> : null}
      {sections['home.plans'] ? <HomePlansTeaser plans={plans} /> : null}
      <HomeFinalCta />
    </MarketingShell>
  );
}
