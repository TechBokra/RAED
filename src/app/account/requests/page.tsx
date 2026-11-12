import type { Metadata } from 'next';
import Link from 'next/link';

import { decidePurchaseRequestAction } from '@/actions/purchase-requests';
import { BookApprovedButton } from '@/components/requests/BookApprovedButton';
import { DecideRequestForm } from '@/components/requests/DecideRequestForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getGuardianRequests, type GuardianRequest } from '@/data/commerce/purchase-requests';
import { isFeatureEnabled } from '@/data/site/feature-flags';
import { requireGuardianAccount } from '@/lib/auth/session';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import { REQUEST_KIND_LABELS, REQUEST_STATUS_LABELS } from '@/lib/requests/schemas';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';

export const metadata: Metadata = { title: 'طلبات الأبناء | رائد' };

function NextStep({ r }: { r: GuardianRequest }) {
  if (r.fulfilled) {
    return (
      <p className="text-sm font-semibold text-raed-green/80">تم الاشتراك/الحجز لهذا الطلب.</p>
    );
  }
  if (!r.available) {
    return (
      <p className="text-sm text-raed-green/70">
        لم يعد هذا الخيار متاحًا. اطلب من ابنك اختيارًا آخر.
      </p>
    );
  }
  if (r.kind === 'plan' && r.planId) {
    return (
      <Link
        href={`/account/enroll?child=${r.childId}&plan=${r.planId}`}
        className="inline-block rounded-xl bg-raed-orange px-4 py-2 text-sm font-bold text-raed-green transition hover:bg-raed-orange/90"
      >
        أكمل الاشتراك والدفع
      </Link>
    );
  }
  if (r.kind === 'workshop' && r.sessionId) {
    return <BookApprovedButton sessionId={r.sessionId} childId={r.childId} />;
  }
  return null;
}

export default async function GuardianRequestsPage() {
  await requireGuardianAccount();
  if (!(await isFeatureEnabled('requests.student_open'))) {
    return <EmptyState>{FEATURE_CLOSED_MESSAGES['requests.student_open']}</EmptyState>;
  }
  const requests = await getGuardianRequests();
  if (!requests) return <LoadError what="الطلبات" />;

  const pending = requests.filter((r) => r.status === 'pending');
  const rest = requests.filter((r) => r.status !== 'pending');

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold">طلبات الأبناء</h1>
        <p className="text-sm text-raed-green/70">
          حين يطلب ابنك باقة أو ورشة تصلك هنا. موافقتك لا تدفع شيئًا؛ بعدها تكمل أنت الاشتراك والدفع
          من حسابك.
        </p>
      </header>

      {requests.length === 0 ? <EmptyState>لا توجد طلبات من أبنائك حتى الآن.</EmptyState> : null}

      {pending.length > 0 ? (
        <section aria-label="بانتظار ردّك" className="space-y-3">
          <h2 className="text-lg font-bold">بانتظار ردّك</h2>
          <ul className="space-y-3">
            {pending.map((r) => (
              <RequestCard key={r.id} r={r}>
                <DecideRequestForm action={decidePurchaseRequestAction} requestId={r.id} />
              </RequestCard>
            ))}
          </ul>
        </section>
      ) : null}

      {rest.length > 0 ? (
        <section aria-label="طلبات سابقة" className="space-y-3">
          <h2 className="text-lg font-bold">طلبات سابقة</h2>
          <ul className="space-y-3">
            {rest.map((r) => (
              <RequestCard key={r.id} r={r}>
                {r.status === 'approved' ? <NextStep r={r} /> : null}
              </RequestCard>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

function RequestCard({ r, children }: { r: GuardianRequest; children: React.ReactNode }) {
  return (
    <li className={`${cardClass} space-y-2`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
          {REQUEST_KIND_LABELS[r.kind]}
        </span>
        <h3 className="font-bold">
          {r.childName} يطلب: {r.targetName}
        </h3>
        <span className="ms-auto text-xs font-bold text-raed-green/70">
          {REQUEST_STATUS_LABELS[r.status]}
        </span>
      </div>
      <p className="text-xs text-raed-green/70">
        {r.kind === 'workshop' && r.startsAt
          ? `موعد الورشة ${formatCairoDateTime(r.startsAt)} · `
          : ''}
        {r.kind === 'plan' && r.sessionsCount ? `${r.sessionsCount} جلسة · ` : ''}
        {r.price !== null ? (r.price > 0 ? `${formatEgp(r.price)} · ` : 'مجانية · ') : ''}
        أُرسل {formatCairoDateTime(r.createdAt)}
      </p>
      {r.note ? <p className="text-sm">رسالته: {r.note}</p> : null}
      {r.decisionNote ? <p className="text-sm text-raed-green/80">ردّك: {r.decisionNote}</p> : null}
      {children}
    </li>
  );
}
