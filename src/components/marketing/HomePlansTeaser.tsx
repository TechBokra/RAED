import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import type { PublicPlan } from '@/data/commerce/public-plans';
import { formatEgp } from '@/lib/format';
import { lowestPerSession } from '@/lib/plans/pricing';
import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

/** معاينة الباقات في الرئيسية. الأرقام من القاعدة؛ لا خطط مفعّلة = رسالة «قريبًا» صادقة. */
export function HomePlansTeaser({
  plans,
  t = DEFAULT_TEXTS,
}: {
  plans: PublicPlan[] | null;
  t?: Texts;
}) {
  const lowest = plans ? lowestPerSession(plans) : null;

  return (
    <section className="border-y border-raed-green/10 bg-white/60 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-2xl font-extrabold sm:text-3xl">{t('home.plans.title')}</h2>
        {lowest !== null ? (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            {t('home.plans.with-price')
              .split('{{price}}')
              .flatMap((part, i) =>
                i === 0
                  ? [part]
                  : [
                      <strong key={`p${i}`} className="text-raed-orange-deep">
                        {formatEgp(lowest)}
                      </strong>,
                      part,
                    ],
              )}
          </p>
        ) : plans !== null ? (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            {t('home.plans.soon')}
          </p>
        ) : (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            {t('home.plans.generic')}
          </p>
        )}
        <Link
          href="/pricing"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-raed-green px-6 py-3 text-sm font-bold text-white transition hover:bg-raed-green-light"
        >
          <span>{lowest !== null ? t('home.plans.cta-plans') : t('home.plans.cta-details')}</span>
          <ArrowLeft className="h-4 w-4 text-raed-orange" />
        </Link>
      </div>
    </section>
  );
}
