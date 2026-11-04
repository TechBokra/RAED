import { Activity, ArrowLeft, Brain, HeartHandshake, MoonStar, Target } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { SlotImage } from '@/components/site/SlotImage';
import type { SiteImageKey } from '@/lib/site/image-slots';

// ملخص أسماء المحاور للرئيسية. التفاصيل الكاملة في PillarsSection (/pillars).
const PILLARS: ReadonlyArray<{ name: string; text: string; slot: SiteImageKey; icon: ReactNode }> =
  [
    {
      name: 'المحور النفسي',
      text: 'الوعي الذاتي والمشاعر والمرونة',
      slot: 'pillarPsychological',
      icon: <Brain aria-hidden="true" />,
    },
    {
      name: 'المحور الاجتماعي',
      text: 'التواصل والقيادة وحل النزاعات',
      slot: 'pillarSocial',
      icon: <HeartHandshake aria-hidden="true" />,
    },
    {
      name: 'المحور الديني والقيمي',
      text: 'الأخلاق والهوية والأمانة',
      slot: 'pillarReligious',
      icon: <MoonStar aria-hidden="true" />,
    },
    {
      name: 'المحور الصحي',
      text: 'العادات البدنية والذهنية والنشاط',
      slot: 'pillarHealth',
      icon: <Activity aria-hidden="true" />,
    },
    {
      name: 'المحور الشخصي',
      text: 'التفكير النقدي وإدارة الوقت',
      slot: 'pillarPersonal',
      icon: <Target aria-hidden="true" />,
    },
  ];

export function HomePillars() {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">
          خمسة محاور لشخصية متوازنة
        </h2>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PILLARS.map((p) => (
            <li
              key={p.name}
              className="overflow-hidden rounded-2xl border border-raed-green/10 bg-white"
            >
              <SlotImage
                slot={p.slot}
                fallback={p.icon}
                sizes="(min-width: 1024px) 20vw, (min-width: 640px) 50vw, 100vw"
                className="rounded-none border-0 shadow-none"
              />
              <div className="p-5">
                <h3 className="text-base font-bold">{p.name}</h3>
                <p className="mt-2 text-sm leading-relaxed text-raed-green/75">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center">
          <Link
            href="/pillars"
            className="inline-flex items-center gap-2 py-2 text-sm font-bold text-raed-orange-deep hover:underline"
          >
            <span>استكشف المحاور بالتفصيل</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
