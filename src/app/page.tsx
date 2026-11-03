import { HeroSection } from '@/components/HeroSection';
import { HomeFinalCta } from '@/components/marketing/HomeFinalCta';
import { HomeJourney } from '@/components/marketing/HomeJourney';
import { HomePillars } from '@/components/marketing/HomePillars';
import { HomePlansTeaser } from '@/components/marketing/HomePlansTeaser';
import { MarketingShell } from '@/components/MarketingShell';
import { getPublicPlans } from '@/data/public-plans';

// معاينة الأسعار من القاعدة وقت الطلب.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const plans = await getPublicPlans();

  return (
    <MarketingShell>
      <HeroSection />
      <HomeJourney />
      <HomePillars />
      <HomePlansTeaser plans={plans} />
      <HomeFinalCta />
    </MarketingShell>
  );
}
