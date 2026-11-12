import { Activity, ArrowLeft, Brain, HeartHandshake, MoonStar, Target } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { SlotImage } from '@/components/site/SlotImage';
import type { SiteImageKey } from '@/lib/site/image-slots';
import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

// ملخص أسماء المحاور للرئيسية. التفاصيل الكاملة في PillarsSection (/pillars).
const PILLARS: ReadonlyArray<{
  id: 'psychological' | 'social' | 'religious' | 'health' | 'personal';
  slot: SiteImageKey;
  icon: ReactNode;
}> = [
  {
    id: 'psychological',
    slot: 'pillarPsychological',
    icon: <Brain aria-hidden="true" />,
  },
  {
    id: 'social',
    slot: 'pillarSocial',
    icon: <HeartHandshake aria-hidden="true" />,
  },
  {
    id: 'religious',
    slot: 'pillarReligious',
    icon: <MoonStar aria-hidden="true" />,
  },
  {
    id: 'health',
    slot: 'pillarHealth',
    icon: <Activity aria-hidden="true" />,
  },
  {
    id: 'personal',
    slot: 'pillarPersonal',
    icon: <Target aria-hidden="true" />,
  },
];

export function HomePillars({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">
          {t('home.pillars.title')}
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PILLARS.map((p) => (
            <li
              key={p.id}
              className="reveal overflow-hidden rounded-2xl border border-raed-green/10 bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <SlotImage
                slot={p.slot}
                fallback={p.icon}
                sizes="(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw"
                className="max-h-44 w-full rounded-none border-0 shadow-none sm:max-h-none"
              />
              <div className="p-5">
                <h3 className="text-base font-bold">{t(`home.pillars.${p.id}.name`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-raed-green/75">
                  {t(`home.pillars.${p.id}.text`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center">
          <Link
            href="/pillars"
            className="inline-flex items-center gap-2 py-2 text-sm font-bold text-raed-orange-deep hover:underline"
          >
            <span>{t('home.pillars.link')}</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
