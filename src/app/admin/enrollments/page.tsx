import type { Metadata } from 'next';

import { assignInstructorAction } from '@/actions/admin-instructors';
import { decidePaymentAction } from '@/actions/admin-payments';
import { AssignInstructorForm } from '@/components/admin/AssignInstructorForm';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminEnrollments } from '@/data/admin-enrollments';
import { getActiveInstructors, getInstructorSuggestions } from '@/data/admin-instructors';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime, formatEgp } from '@/lib/format';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'الاشتراكات | إدارة رائد' };

export default async function AdminEnrollmentsPage() {
  await requirePermission('canConfirmPayments');
  const [rows, canConfirm, canAssign, instructors] = await Promise.all([
    getAdminEnrollments(),
    hasPermission('canConfirmPayments'),
    hasPermission('canManageEnrollments'),
    getActiveInstructors(),
  ]);

  if (!rows) {
    return <LoadError what="الاشتراكات" />;
  }

  // اقتراحات المدربين للاشتراكات النشطة التي تنتظر تعيينًا فقط (دالة القاعدة تتحقق من الصلاحية).
  const suggestionsById = new Map(
    canAssign
      ? await Promise.all(
          rows
            .filter((r) => r.status === 'active' && !r.instructorId)
            .map(async (r) => [r.id, await getInstructorSuggestions(r.id)] as const),
        )
      : [],
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الاشتراكات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          افتح الإيصال وقارن المبلغ والرقم المرجعي بما وصل فعلًا، ثم أكّد أو ارفض. التأكيد يفعّل
          الاشتراك ويولّد جلساته.
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState>لا اشتراكات بعد.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {rows.map((e) => (
            <li
              key={e.id}
              className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5"
            >
              <div>
                <p className="font-bold">
                  {e.childName} · {e.planName}
                </p>
                <p className="text-sm text-raed-green/70">
                  ولي الأمر: {e.guardianName} ·{' '}
                  <span className="tabular-nums">{formatEgp(e.amount)}</span>
                  {e.discountAmount > 0
                    ? ` (بعد خصم ${formatEgp(e.discountAmount)}${e.discountCode ? ` بالكود ${e.discountCode}` : ''})`
                    : ''}{' '}
                  · {ENROLLMENT_STATUS_LABELS[e.status] ?? e.status}
                </p>
                <p className="text-sm text-raed-green/70">
                  المرجع:{' '}
                  <span className="tabular-nums" dir="ltr">
                    {e.reference}
                  </span>{' '}
                  · {formatCairoDateTime(e.createdAt)}
                </p>
              </div>
              {e.status === 'active' && !e.instructorId && canAssign ? (
                <div className="border-t border-raed-green/10 pt-3">
                  <AssignInstructorForm
                    action={assignInstructorAction}
                    enrollmentId={e.id}
                    instructors={instructors ?? []}
                    suggestions={suggestionsById.get(e.id) ?? null}
                  />
                </div>
              ) : null}
              {e.status === 'awaiting_verification' ? (
                <div className="space-y-3 border-t border-raed-green/10 pt-3">
                  {e.receiptUrl ? (
                    <a
                      href={e.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-bold text-raed-orange-deep hover:underline"
                    >
                      عرض الإيصال (الرابط مؤقت لـ5 دقائق)
                    </a>
                  ) : (
                    <p className="text-sm text-red-600">تعذّر فتح الإيصال. حدّث الصفحة.</p>
                  )}
                  {canConfirm ? (
                    <DecisionForm
                      action={decidePaymentAction}
                      hidden={{ enrollmentId: e.id }}
                      noteLabel="سبب الرفض (يصل لولي الأمر)"
                      approveLabel="تأكيد الدفع"
                      rejectLabel="رفض الإيصال"
                      confirmApprove="تأكيد الدفع وتفعيل الاشتراك؟ تأكد أن المبلغ وصل فعلًا."
                    />
                  ) : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
