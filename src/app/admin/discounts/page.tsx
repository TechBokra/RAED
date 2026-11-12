import type { Metadata } from 'next';

import { createDiscountAction, setDiscountActiveAction } from '@/actions/admin/discounts';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { CreateDiscountForm } from '@/components/admin/CreateDiscountForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getDiscountCodes } from '@/data/admin/discounts';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime, formatEgp } from '@/lib/format';

export const metadata: Metadata = { title: 'أكواد الخصم | إدارة رائد' };

export default async function DiscountsPage() {
  await requirePermission('canManageSettings');
  const rows = await getDiscountCodes();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">أكواد الخصم</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          يُدخل ولي الأمر الكود عند الاشتراك ويُحسب الخصم من الخادم على سعر الخطة. لا يمكن تعديل
          قيمة الكود بعد إنشائه؛ أوقفه وأنشئ كودًا جديدًا. إلغاء اشتراك قبل تأكيد الدفع يُرجع
          استخدام الكود.
        </p>
      </div>

      <section
        aria-label="كود جديد"
        className="rounded-2xl border border-raed-green/10 bg-white p-6"
      >
        <h2 className="mb-4 font-bold">كود جديد</h2>
        <CreateDiscountForm action={createDiscountAction} />
      </section>

      <section aria-label="الأكواد" className="space-y-3">
        <h2 className="text-lg font-bold">الأكواد الحالية</h2>
        {!rows ? (
          <LoadError what="الأكواد" />
        ) : rows.length === 0 ? (
          <EmptyState>لا أكواد بعد.</EmptyState>
        ) : (
          <ul className="space-y-3">
            {rows.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-raed-green/10 bg-white p-4"
              >
                <div>
                  <p className="font-bold" dir="ltr">
                    {d.code}
                  </p>
                  <p className="text-sm text-raed-green/70">
                    {d.kind === 'percent' ? `${d.value}%` : formatEgp(d.value)} · استُخدم{' '}
                    <span className="tabular-nums">{d.usesCount}</span>
                    {d.maxUses !== null ? ` من ${d.maxUses}` : ''} ·{' '}
                    {d.maxPerGuardian === null
                      ? 'بلا حد لكل ولي أمر'
                      : `${d.maxPerGuardian} لكل ولي أمر`}{' '}
                    · {d.validFrom ? `يبدأ ${formatCairoDateTime(d.validFrom)} · ` : ''}
                    {d.validUntil
                      ? `ينتهي ${formatCairoDateTime(d.validUntil)}`
                      : 'بلا تاريخ انتهاء'}{' '}
                    · {d.isActive ? 'مفعّل' : 'موقوف'}
                  </p>
                  {d.note ? <p className="text-xs text-raed-green/70">{d.note}</p> : null}
                </div>
                <AdminActionForm
                  action={setDiscountActiveAction}
                  hidden={{ id: d.id, active: d.isActive ? 'false' : 'true' }}
                  label={d.isActive ? 'إيقاف' : 'تفعيل'}
                  tone="neutral"
                  {...(d.isActive ? { confirmMessage: 'إيقاف هذا الكود؟' } : {})}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
