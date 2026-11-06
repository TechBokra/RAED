import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import type { PublicPlan } from '@/data/public-plans';
import { formatEgp } from '@/lib/format';
import { lowestPerSession } from '@/lib/pricing';

/** معاينة الباقات في الرئيسية. الأرقام من القاعدة؛ لا خطط مفعّلة = رسالة «قريبًا» صادقة. */
export function HomePlansTeaser({ plans }: { plans: PublicPlan[] | null }) {
  const lowest = plans ? lowestPerSession(plans) : null;

  return (
    <section className="border-y border-raed-green/10 bg-white/60 py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="text-2xl font-extrabold sm:text-3xl">الباقات</h2>
        {lowest !== null ? (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            للجلسة الفردية الواحدة <strong className="text-raed-orange">{formatEgp(lowest)}</strong>{' '}
            في الباقة الأطول، وأعلى قليلًا في الباقات الأقصر. السعر الإجمالي معلن قبل أي التزام.
          </p>
        ) : plans !== null ? (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            باب الاشتراك يفتح قريبًا. أنشئ حسابك الآن وأضف ملف طفلك لتكون جاهزًا.
          </p>
        ) : (
          <p className="mt-4 text-base leading-relaxed text-raed-green/80">
            اطّلع على تفاصيل الباقات وطريقة الاشتراك والدفع.
          </p>
        )}
        <Link
          href="/pricing"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-raed-green px-6 py-3 text-sm font-bold text-white transition hover:bg-raed-green-light"
        >
          <span>{lowest !== null ? 'شاهد الباقات' : 'تفاصيل الاشتراك'}</span>
          <ArrowLeft className="h-4 w-4 text-raed-orange" />
        </Link>
      </div>
    </section>
  );
}
