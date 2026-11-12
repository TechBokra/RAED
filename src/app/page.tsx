import { AdSlot } from '@/components/ads/AdSlot';
import { HeroSection } from '@/components/marketing/HeroSection';
import { HomeFinalCta } from '@/components/marketing/HomeFinalCta';
import { HomeJourney } from '@/components/marketing/HomeJourney';
import { HomePillars } from '@/components/marketing/HomePillars';
import { HomePlansTeaser } from '@/components/marketing/HomePlansTeaser';
import { MarketingShell } from '@/components/site/MarketingShell';
import { getPublicPlans } from '@/data/commerce/public-plans';
import { getSiteSections } from '@/data/site/site-sections';
import { getSiteTexts } from '@/data/site/site-texts';

// صفحة ساكنة تُجدَّد كل خمس دقائق وفورًا عند حفظ الإدارة (وسوم التخزين في lib/public-cache.ts).
export const revalidate = 300;

export default async function HomePage() {
  const [plans, sections, t] = await Promise.all([
    getPublicPlans(),
    getSiteSections(),
    getSiteTexts(),
  ]);

  return (
    <MarketingShell>
      <HeroSection t={t} />
      {sections['home.journey'] ? <HomeJourney t={t} /> : null}
      {sections['home.pillars'] ? <HomePillars t={t} /> : null}
      <AdSlot page="home" />
      {sections['home.plans'] ? <HomePlansTeaser plans={plans} t={t} /> : null}
      <HomeFinalCta t={t} />
    </MarketingShell>
  );
}
