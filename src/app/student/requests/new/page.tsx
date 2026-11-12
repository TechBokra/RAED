import type { Metadata } from 'next';
import Link from 'next/link';

import { sendPurchaseRequestAction } from '@/actions/purchase-requests';
import { SendRequestForm } from '@/components/requests/SendRequestForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getPublishedOfferings } from '@/data/commerce/offerings';
import { getPublicPlans } from '@/data/commerce/public-plans';
import { hasSeparateGuardian } from '@/data/commerce/purchase-requests';
import { getPublicWorkshopSessions } from '@/data/commerce/workshop-sessions';
import { getEnrollOptions } from '@/data/guardian/enrollment';
import { isFeatureEnabled } from '@/data/site/feature-flags';
import { getOwnChildId } from '@/data/student/child-progress';
import { requireRole } from '@/lib/auth/session';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import { isUuid } from '@/lib/ids';
import { matchEquivalentPlan } from '@/lib/plans/match';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'طلب جديد | رائد' };

type Props = { searchParams: Promise<{ kind?: string; plan?: string; session?: string }> };

function Missing({ href, label }: { href: string; label: string }) {
  return (
    <div className="space-y-3">
      <EmptyState>هذا الاختيار غير متاح الآن أو لا يناسب عمرك.</EmptyState>
      <Link href={href} className="text-sm font-bold text-raed-orange-deep hover:underline">
        {label}
      </Link>
    </div>
  );
}

export default async function NewRequestPage({ searchParams }: Props) {
  const profile = await requireRole(['student', 'member']);
  const { kind, plan, session } = await searchParams;

  if (!(await isFeatureEnabled('requests.student_open'))) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['requests.student_open']}</EmptyState>;
  }
  if (!(await hasSeparateGuardian(profile.id))) {
    return <EmptyState>الطلبات لحسابات الأبناء المرتبطة بولي أمر.</EmptyState>;
  }

  let summary: { title: string; lines: string[]; kind: 'plan' | 'workshop'; targetId: string };

  if (kind === 'plan' && plan && isUuid(plan)) {
    const child = await getOwnChildId();
    const options = child ? await getEnrollOptions(child.id) : null;
    if (!options) return <LoadError what="الباقات" />;
    const requested = (await getPublicPlans())?.find((p) => p.id === plan);
    const match =
      matchEquivalentPlan(options.plans, requested) ?? options.plans.find((p) => p.id === plan);
    if (!match) return <Missing href="/pricing" label="رجوع للباقات" />;
    summary = {
      title: match.name,
      lines: [
        `${match.sessionsCount} جلسة على مدى ${match.durationMonths} أشهر تقريبًا`,
        `السعر ${formatEgp(match.priceTotal)}`,
      ],
      kind: 'plan',
      targetId: match.id,
    };
  } else if (kind === 'workshop' && session && isUuid(session)) {
    const [sessions, offerings] = await Promise.all([
      getPublicWorkshopSessions(),
      getPublishedOfferings(),
    ]);
    if (!sessions) return <LoadError what="مواعيد الورش" />;
    const s = sessions.find((x) => x.id === session);
    const offering = s ? offerings?.find((o) => o.id === s.offeringId) : undefined;
    if (!s || !offering) return <Missing href="/workshops" label="رجوع للورش" />;
    summary = {
      title: offering.title,
      lines: [
        formatCairoDateTime(s.startsAt),
        `يقدّمها ${s.host}`,
        s.priceEgp > 0 ? `السعر ${formatEgp(s.priceEgp)}` : 'مجانية',
        s.seatsLeft > 0 ? `متبقٍ ${s.seatsLeft} مقاعد` : 'اكتملت المقاعد',
      ],
      kind: 'workshop',
      targetId: s.id,
    };
  } else {
    return <Missing href="/student/requests" label="رجوع لطلباتي" />;
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <h1 className="text-2xl font-bold">طلب جديد لولي أمرك</h1>
      <section className={`${cardClass} space-y-2`}>
        <h2 className="font-bold">{summary.title}</h2>
        <ul className="list-disc space-y-1 ps-5 text-sm text-raed-green/80">
          {summary.lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      </section>
      <SendRequestForm
        action={sendPurchaseRequestAction}
        kind={summary.kind}
        targetId={summary.targetId}
      />
      <p className="text-sm">
        <Link href="/student/requests" className="font-bold text-raed-orange-deep hover:underline">
          طلباتي
        </Link>
      </p>
    </div>
  );
}
