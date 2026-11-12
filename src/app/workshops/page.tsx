import { Activity, Brain, GraduationCap, HeartHandshake, MoonStar, Target } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { PageHero } from '@/components/marketing/PageHero';
import { WorkshopCatalog } from '@/components/marketing/WorkshopCatalog';
import { MarketingShell } from '@/components/site/MarketingShell';
import { SlotImage } from '@/components/site/SlotImage';
import { LoadError } from '@/components/ui/PageStates';
import { getPublishedOfferings } from '@/data/commerce/offerings';
import { getSiteSections } from '@/data/site/site-sections';
import { getSiteTexts } from '@/data/site/site-texts';
import { OTHER_GROUP } from '@/lib/offerings/catalog';
import type { SiteImageKey } from '@/lib/site/image-slots';

export const metadata: Metadata = {
  title: 'الورش والخدمات الاستشارية | رائد',
  description:
    'ورش تدريبية قصيرة لكل محور من محاور رائد الخمسة، وخدمات استشارية للأسر والمدارس. سجّل اهتمامك وسنتواصل معك.',
};

// الصفحة ساكنة تتجدد كل 5 دقائق، وتُبطَل فورًا عند أي تغيير من لوحة الإدارة (الوسم offerings).
export const revalidate = 300;

// صورة رأس كل مجموعة: مساحة المحور من «صور الموقع»، أو مساحة الورش العامة. لوحة زخرفية حتى ترفع الإدارة صورة.
const GROUP_VISUALS: Record<string, { slot: SiteImageKey; icon: ReactNode }> = {
  psychological: { slot: 'pillarPsychological', icon: <Brain aria-hidden="true" /> },
  social: { slot: 'pillarSocial', icon: <HeartHandshake aria-hidden="true" /> },
  religious: { slot: 'pillarReligious', icon: <MoonStar aria-hidden="true" /> },
  health: { slot: 'pillarHealth', icon: <Activity aria-hidden="true" /> },
  personal: { slot: 'pillarPersonal', icon: <Target aria-hidden="true" /> },
  [OTHER_GROUP]: { slot: 'workshopsGeneral', icon: <GraduationCap aria-hidden="true" /> },
};

export default async function WorkshopsPage() {
  const t = await getSiteTexts();
  if (!(await getSiteSections())['page.workshops']) notFound();
  const offerings = await getPublishedOfferings();

  return (
    <MarketingShell>
      <PageHero
        slot="heroWorkshops"
        icon={<GraduationCap aria-hidden="true" />}
        eyebrow={t('workshops.hero.eyebrow')}
        title={t('workshops.hero.title')}
        lead={t('workshops.hero.lead')}
      />
      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          {offerings === null ? (
            <LoadError what="الورش" />
          ) : offerings.length === 0 ? (
            <div className="rounded-3xl border border-raed-green/15 bg-white p-8 text-center sm:p-12">
              <h2 className="text-xl font-extrabold sm:text-2xl">الورش تُعلن قريبًا</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-raed-green/75">
                نجهّز أولى الورش. يمكنك في الأثناء البدء بالجلسات الأسبوعية.
              </p>
              <Link
                href="/pricing"
                className="mt-6 inline-block rounded-xl bg-raed-orange px-6 py-3 text-sm font-bold text-raed-green transition hover:bg-raed-orange/90"
              >
                عرض الباقات
              </Link>
            </div>
          ) : (
            <WorkshopCatalog
              offerings={offerings}
              tabTexts={{
                workshop: {
                  label: t('workshops.tab.workshops.label'),
                  lead: t('workshops.tab.workshops.lead'),
                },
                consultation: {
                  label: t('workshops.tab.consultations.label'),
                  lead: t('workshops.tab.consultations.lead'),
                },
              }}
              headerImages={Object.fromEntries(
                Object.entries(GROUP_VISUALS).map(([key, v]) => [
                  key,
                  <SlotImage
                    key={key}
                    slot={v.slot}
                    fallback={v.icon}
                    sizes="(min-width: 640px) 16vw, 33vw"
                    bare
                    tone={key === OTHER_GROUP ? 'orange' : 'green'}
                  />,
                ]),
              )}
            />
          )}
        </div>
      </section>
    </MarketingShell>
  );
}
