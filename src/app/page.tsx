import { AdSlot } from '@/components/ads/AdSlot';
import { HeroSection } from '@/components/HeroSection';
import { HomeFinalCta } from '@/components/marketing/HomeFinalCta';
import { HomeJourney } from '@/components/marketing/HomeJourney';
import { HomePillars } from '@/components/marketing/HomePillars';
import { HomePlansTeaser } from '@/components/marketing/HomePlansTeaser';
import { MarketingShell } from '@/components/MarketingShell';
import { getPublicPlans } from '@/data/public-plans';
import { getSiteSections } from '@/data/site-sections';

// صفحة ساكنة تُجدَّد كل خمس دقائق وفورًا عند حفظ الإدارة (وسوم التخزين في lib/public-cache.ts).
export const revalidate = 300;

export default async function HomePage() {
  const [plans, sections] = await Promise.all([getPublicPlans(), getSiteSections()]);

  return (
    <MarketingShell>
      <HeroSection />
      {sections['home.journey'] ? <HomeJourney /> : null}
      {sections['home.pillars'] ? <HomePillars /> : null}
      <AdSlot page="home" />
      {sections['home.plans'] ? <HomePlansTeaser plans={plans} /> : null}
      <HomeFinalCta />
    </MarketingShell>
  );
}
