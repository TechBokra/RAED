import type { Metadata } from 'next';
import Link from 'next/link';

import { cancelPurchaseRequestAction } from '@/actions/purchase-requests';
import { CancelRequestForm } from '@/components/requests/CancelRequestForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getMyRequests, hasSeparateGuardian } from '@/data/commerce/purchase-requests';
import { isFeatureEnabled } from '@/data/site/feature-flags';
import { requireRole } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import {
  REQUEST_KIND_LABELS,
  REQUEST_STATUS_LABELS,
  type RequestStatus,
} from '@/lib/requests/schemas';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'طلباتي | رائد' };

const STATUS_STYLE: Record<RequestStatus, string> = {
  pending: 'bg-raed-orange-light text-raed-green',
  approved: 'bg-raed-sand text-raed-green',
  declined: 'bg-red-50 text-red-700',
  cancelled: 'bg-raed-green/10 text-raed-green/70',
};

type Props = { searchParams: Promise<{ sent?: string }> };

export default async function StudentRequestsPage({ searchParams }: Props) {
  const { sent } = await searchParams;
  const profile = await requireRole(['student', 'member']);
  if (!(await isFeatureEnabled('requests.student_open'))) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['requests.student_open']}</EmptyState>;
  }
  if (!(await hasSeparateGuardian(profile.id))) {
    return <EmptyState>الطلبات لحسابات الأبناء المرتبطة بولي أمر.</EmptyState>;
  }
  const requests = await getMyRequests();
  if (!requests) return <LoadError what="طلباتك" />;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">طلباتي</h1>
        <p className="text-sm text-raed-green/70">
          اختر باقة أو ورشة من الموقع وأرسلها لولي أمرك. هو يوافق ثم يكمل الاشتراك والدفع.
        </p>
        <p className="flex flex-wrap gap-2 text-sm">
          <Link
            href="/pricing"
            className="rounded-xl bg-raed-orange px-4 py-2 font-bold text-raed-green transition hover:bg-raed-orange/90"
          >
            تصفّح الباقات
          </Link>
          <Link
            href="/workshops"
            className="rounded-xl border border-raed-green/30 px-4 py-2 font-semibold hover:bg-raed-sand/50"
          >
            تصفّح الورش
          </Link>
        </p>
      </header>

      {sent === '1' ? (
        <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm font-bold">
          أُرسل طلبك إلى ولي أمرك. سنخبرك حين يرد.
        </p>
      ) : null}

      {requests.length === 0 ? (
        <EmptyState>لم ترسل أي طلب بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {requests.map((r) => (
            <li key={r.id} className={`${cardClass} space-y-2`}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                  {REQUEST_KIND_LABELS[r.kind]}
                </span>
                <h2 className="font-bold">{r.targetName}</h2>
                <span
                  className={`ms-auto rounded-full px-3 py-1 text-xs font-bold ${STATUS_STYLE[r.status]}`}
                >
                  {REQUEST_STATUS_LABELS[r.status]}
                </span>
              </div>
              <p className="text-xs text-raed-green/70">
                {r.kind === 'workshop' && r.startsAt
                  ? `موعد الورشة ${formatCairoDateTime(r.startsAt)} · `
                  : r.sessionsCount
                    ? `${r.sessionsCount} جلسة · `
                    : ''}
                أُرسل {formatCairoDateTime(r.createdAt)}
              </p>
              {r.note ? <p className="text-sm">رسالتك: {r.note}</p> : null}
              {r.decisionNote ? (
                <p className="rounded-xl bg-raed-cream/60 px-3 py-2 text-sm">
                  ردّ ولي أمرك: {r.decisionNote}
                </p>
              ) : null}
              {r.status === 'pending' ? (
                <CancelRequestForm action={cancelPurchaseRequestAction} requestId={r.id} />
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
