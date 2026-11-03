import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

import type { PublicPlan } from '@/data/public-plans';
import { ageBandLabel } from '@/lib/age';
import { formatEgp } from '@/lib/format';
import { bestValueIndex, pricePerSession } from '@/lib/pricing';

type Props = { plans: PublicPlan[] };

/** بطاقات الباقات من القاعدة. لا أسعار أو شارات مكتوبة في الكود: كلها محسوبة من البيانات. */
export function PlanCards({ plans }: Props) {
  const best = bestValueIndex(plans);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {plans.map((plan, i) => (
        <article
          key={plan.id}
          className="relative flex flex-col rounded-3xl border border-raed-green/15 bg-white p-7 shadow-xs"
        >
          {best === i ? (
            <span className="absolute -top-3 right-6 rounded-full bg-raed-orange px-3 py-1 text-xs font-bold text-white">
              الأقل تكلفة للجلسة
            </span>
          ) : null}
          <h3 className="text-xl font-extrabold">{plan.name}</h3>
          <p className="mt-1 text-xs text-raed-green/65">
            {plan.programName} · {ageBandLabel(plan.ageBand)}
          </p>

          <p className="mt-5 text-3xl font-extrabold text-raed-orange">
            {formatEgp(plan.priceTotal)}
          </p>
          <p className="text-xs text-raed-green/65">
            بمعدل {formatEgp(pricePerSession(plan))} للجلسة
          </p>

          <ul className="mt-5 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-raed-orange" />
              <span>{new Intl.NumberFormat('ar-EG').format(plan.sessionsCount)} جلسة فردية</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-raed-orange" />
              <span>على مدى {new Intl.NumberFormat('ar-EG').format(plan.durationMonths)} أشهر</span>
            </li>
          </ul>

          <Link
            href="/signup"
            className="mt-7 rounded-xl bg-raed-orange px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-raed-orange-hover"
          >
            ابدأ الاشتراك
          </Link>
        </article>
      ))}
    </div>
  );
}
