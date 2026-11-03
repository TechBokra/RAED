import type { Metadata } from 'next';

import { decideSessionChangeAction } from '@/actions/admin-support';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminChangeRequests } from '@/data/admin-support';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_BY_PARTY } from '@/lib/labels';
import { CHANGE_STATUS_LABELS } from '@/lib/session-support/schemas';

export const metadata: Metadata = { title: 'طلبات تغيير المواعيد | إدارة رائد' };

export default async function SessionChangesPage() {
  await requirePermission('canManageEnrollments');
  const rows = await getAdminChangeRequests();

  if (!rows) {
    return <LoadError what="الطلبات" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">طلبات تغيير المواعيد</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          الموافقة تحدّث موعد الجلسة وتُشعر الأطراف. يمنع النظام تلقائيًا الموعد الذي يتعارض مع جلسة
          أخرى للمدرب.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState>لا طلبات حتى الآن.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => (
            <li
              key={r.id}
              className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
            >
              <div>
                <p className="font-bold">
                  {r.childName} · الجلسة <span className="tabular-nums">{r.sessionPosition}</span>
                </p>
                <p className="text-sm text-raed-green/70">
                  الطالب: {ROLE_BY_PARTY[r.requesterRole] ?? r.requesterRole} ·{' '}
                  {CHANGE_STATUS_LABELS[r.status] ?? r.status} · {formatCairoDateTime(r.createdAt)}
                </p>
              </div>
              <dl className="grid gap-1 text-sm sm:grid-cols-2">
                <div>
                  <dt className="inline font-semibold">الموعد الحالي: </dt>
                  <dd className="inline">{r.currentAt ? formatCairoDateTime(r.currentAt) : '—'}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">الموعد المقترح: </dt>
                  <dd className="inline">{formatCairoDateTime(r.proposedAt)}</dd>
                </div>
              </dl>
              <p className="text-sm">
                <span className="font-semibold">السبب: </span>
                {r.reason}
              </p>
              {r.status === 'pending' ? (
                <div className="border-t border-raed-green/10 pt-3">
                  <DecisionForm
                    action={decideSessionChangeAction}
                    hidden={{ requestId: r.id }}
                    noteLabel="ملاحظة (إلزامية عند الرفض، وتصل لصاحب الطلب)"
                    approveLabel="موافقة وتحديث الموعد"
                    rejectLabel="رفض"
                  />
                </div>
              ) : r.adminNote ? (
                <p className="text-sm text-raed-green/70">ملاحظة الإدارة: {r.adminNote}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
