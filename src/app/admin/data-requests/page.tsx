import type { Metadata } from 'next';

import { resolveDataRequestAction } from '@/actions/privacy';
import { DataRequestActions } from '@/components/admin/DataRequestActions';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getDataRequests } from '@/data/admin-data-requests';
import { requirePermission } from '@/lib/auth/session';
import { DATA_REQUEST_KIND_LABELS, DATA_REQUEST_STATUS_LABELS } from '@/lib/privacy/schemas';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const metadata: Metadata = { title: 'طلبات البيانات | إدارة رائد' };

const dateFormat = new Intl.DateTimeFormat('ar-EG', {
  timeZone: 'Africa/Cairo',
  dateStyle: 'medium',
});

export default async function DataRequestsPage() {
  await requirePermission('canManageUsers');
  const requests = await getDataRequests();
  if (!requests) return <LoadError what="طلبات البيانات" />;

  const openCount = requests.filter((r) => r.status === 'open' || r.status === 'in_review').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">طلبات حذف وتصدير البيانات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {openCount} طلب مفتوح. التنفيذ الفعلي (حذف أو تصدير) يتم يدويًا بعد مراجعتك؛ اضغط «تم
          التنفيذ» بعد إتمامه فقط. احتفظ بما يوجبه القانون من سجلات مالية.
        </p>
      </div>
      {requests.length === 0 ? (
        <EmptyState>لا طلبات بعد.</EmptyState>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <article key={r.id} className={`${cardClass} space-y-3`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-bold">
                  {DATA_REQUEST_KIND_LABELS[r.kind]}
                  {r.childName ? ` — ${r.childName}` : ''}
                </p>
                <span className="rounded-full bg-raed-sand px-2.5 py-0.5 text-xs font-bold">
                  {DATA_REQUEST_STATUS_LABELS[r.status]}
                </span>
                <time className="ms-auto text-xs text-raed-green/60" dateTime={r.createdAt}>
                  {dateFormat.format(new Date(r.createdAt))}
                </time>
              </div>
              <p className="text-sm">
                مقدّم الطلب: <span className="font-semibold">{r.requesterName}</span>
                {r.requesterPhone ? (
                  <>
                    {' · '}
                    <a
                      href={buildWhatsAppLink(
                        r.requesterPhone,
                        'السلام عليكم، بخصوص طلبك في رائد.',
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      dir="ltr"
                      className="font-bold text-raed-orange hover:underline"
                    >
                      +{r.requesterPhone}
                    </a>
                  </>
                ) : null}
              </p>
              {r.note ? <p className="text-sm">ملاحظته: {r.note}</p> : null}
              {r.reviewNote ? (
                <p className="text-sm text-raed-green/80">ملاحظة المراجعة: {r.reviewNote}</p>
              ) : null}
              <DataRequestActions
                requestId={r.id}
                status={r.status}
                action={resolveDataRequestAction}
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
