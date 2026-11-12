import { ArrowLeft, Route } from 'lucide-react';
import Link from 'next/link';

import { SlotImage } from '@/components/site/SlotImage';
import { formatNumber } from '@/lib/format';
import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

const STEPS = ['s1', 's2', 's3', 's4'] as const;

export function HomeJourney({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  return (
    <section className="border-y border-raed-green/10 bg-white/60 py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <h2 className="text-center text-2xl font-extrabold sm:text-3xl">
          {t('home.journey.title')}
        </h2>
        <div className="mt-10 grid items-center gap-8 lg:grid-cols-[1fr_22rem]">
          <ol className="grid gap-5 sm:grid-cols-2">
            {STEPS.map((step, i) => (
              <li
                key={step}
                className="reveal rounded-2xl border border-raed-green/10 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-raed-orange/15 text-sm font-bold tabular-nums text-raed-orange-deep">
                  {formatNumber(i + 1)}
                </span>
                <h3 className="mt-2 text-base font-bold">{t(`home.journey.${step}.title`)}</h3>
                <p className="mt-2 text-sm leading-relaxed text-raed-green/75">
                  {t(`home.journey.${step}.text`)}
                </p>
              </li>
            ))}
          </ol>
          <SlotImage
            slot="homeJourney"
            fallback={<Route aria-hidden="true" />}
            className="mx-auto w-full max-w-md"
          />
        </div>
        <div className="mt-8 text-center">
          <Link
            href="/how-it-works"
            className="inline-flex items-center gap-2 py-2 text-sm font-bold text-raed-orange-deep hover:underline"
          >
            <span>{t('home.journey.link')}</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
