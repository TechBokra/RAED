import type { Metadata } from 'next';

import { assignInstructorAction } from '@/actions/admin/instructors';
import { decideInstallmentAction, decidePaymentAction } from '@/actions/admin/payments';
import { AssignInstructorForm } from '@/components/admin/AssignInstructorForm';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminEnrollments } from '@/data/admin/enrollments';
import { getActiveInstructors, getInstructorSuggestions } from '@/data/admin/instructors';
import { getAdminInstallmentQueue } from '@/data/commerce/finance';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { cairoToday } from '@/lib/cairo-time';
import { formatCairoDate, formatCairoDateTime, formatEgp } from '@/lib/format';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'الاشتراكات | إدارة رائد' };

export default async function AdminEnrollmentsPage() {
  await requirePermission('canConfirmPayments');
  const [rows, queue, canConfirm, canAssign, instructors] = await Promise.all([
    getAdminEnrollments(),
    getAdminInstallmentQueue(cairoToday()),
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

      {queue && (queue.awaiting.length > 0 || queue.overdue.length > 0) ? (
        <section aria-label="الأقساط" className="space-y-4">
          <h2 className="text-lg font-bold">الأقساط اللاحقة</h2>
          {queue.awaiting.length > 0 ? (
            <div className="space-y-3">
              <h3 className="font-bold">إيصالات أقساط بانتظار التأكيد</h3>
              <ul className="space-y-3">
                {queue.awaiting.map((i) => (
                  <li
                    key={i.id}
                    className="space-y-3 rounded-2xl border border-raed-orange/30 bg-white p-5"
                  >
                    <p className="font-bold">
                      {i.childName} · {i.planName} · القسط{' '}
                      <span className="tabular-nums">{i.seq}</span>{' '}
                      <span className="tabular-nums">{formatEgp(i.amount)}</span>
                    </p>
                    <p className="text-sm text-raed-green/70">
                      ولي الأمر: {i.guardianName} · الاستحقاق {formatCairoDate(i.dueOn)}
                    </p>
                    {i.receiptUrl ? (
                      <a
                        href={i.receiptUrl}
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
                        action={decideInstallmentAction}
                        hidden={{ installmentId: i.id }}
                        noteLabel="سبب الرفض (يصل لولي الأمر)"
                        approveLabel="تأكيد القسط"
                        rejectLabel="رفض الإيصال"
                        confirmApprove="تأكيد القسط؟ تأكد أن المبلغ وصل فعلًا."
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {queue.overdue.length > 0 ? (
            <div className="space-y-3">
              <h3 className="font-bold">أقساط متأخرة</h3>
              <ul className="space-y-2">
                {queue.overdue.map((i) => (
                  <li key={i.id} className="rounded-2xl border border-red-200 bg-white p-4 text-sm">
                    <span className="font-bold">
                      {i.childName} · {i.planName}
                    </span>{' '}
                    · القسط <span className="tabular-nums">{i.seq}</span>{' '}
                    <span className="tabular-nums">{formatEgp(i.amount)}</span> · استحق{' '}
                    {formatCairoDate(i.dueOn)} · ولي الأمر: {i.guardianName}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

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
