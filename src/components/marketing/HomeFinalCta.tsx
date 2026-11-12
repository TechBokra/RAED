import { Rocket } from 'lucide-react';
import Link from 'next/link';

import { SlotImage } from '@/components/site/SlotImage';
import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

export function HomeFinalCta({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  return (
    <section className="py-14 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:gap-12 lg:px-8">
        <div className="text-center lg:text-start">
          <h2 className="text-2xl font-extrabold sm:text-3xl">{t('home.cta.title')}</h2>
          <p className="mt-3 text-sm text-raed-green/75">{t('home.cta.text')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Link
              href="/signup"
              className="rounded-xl bg-raed-orange px-7 py-3 text-sm font-bold text-raed-green transition hover:bg-raed-orange/90"
            >
              {t('home.cta.primary')}
            </Link>
            <Link
              href="/faq"
              className="rounded-xl border border-raed-green/30 px-7 py-3 text-sm font-semibold transition hover:bg-raed-sand/50"
            >
              {t('home.cta.secondary')}
            </Link>
          </div>
        </div>
        <SlotImage
          slot="homeCta"
          fallback={<Rocket aria-hidden="true" />}
          className="mx-auto w-full max-w-xl"
        />
      </div>
    </section>
  );
}
