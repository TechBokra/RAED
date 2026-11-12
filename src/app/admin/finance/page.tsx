import type { Metadata } from 'next';
import Link from 'next/link';

import {
  createSchemeAction,
  saveCostsAction,
  saveInstallmentsAction,
  savePaymentsAction,
  setSchemeActiveAction,
} from '@/actions/admin/finance';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import {
  CostsForm,
  InstallmentsForm,
  PaymentsForm,
  SchemeForm,
} from '@/components/admin/FinanceForms';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getFinanceAdminView, getPlanPrices } from '@/data/commerce/finance';
import { requirePermission } from '@/lib/auth/session';
import { DEFAULT_COSTS, planMargin, splitInstallments } from '@/lib/finance/model';
import { formatEgp } from '@/lib/format';

export const metadata: Metadata = { title: 'المال والأقساط | إدارة رائد' };

const section = 'space-y-4 rounded-2xl border border-raed-green/10 bg-white p-6';

export default async function FinancePage() {
  await requirePermission('canManageSettings');
  const [view, plans] = await Promise.all([getFinanceAdminView(), getPlanPrices()]);
  if (!view) return <LoadError what="إعدادات المال" />;

  const samplePrice = plans?.find((p) => p.sessionsCount === 12)?.priceTotal ?? 7200;
  const gatewayReady = view.gateway.secretKey && view.gateway.webhookSecret;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">المال والأقساط</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          كل قيمة مالية هنا تُعدَّل من اللوحة دون تعديل في الكود، وتنعكس فورًا على نموذج الاشتراك
          وصفحات الدفع والمؤشرات.
        </p>
        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-raed-orange-deep">
          <li>
            <Link href="/admin/plans" className="hover:underline">
              أسعار الخطط
            </Link>
          </li>
          <li>
            <Link href="/admin/discounts" className="hover:underline">
              أكواد الخصم والمواسم
            </Link>
          </li>
          <li>
            <Link href="/admin/settings" className="hover:underline">
              أرقام التحويل (إنستاباي وفودافون كاش)
            </Link>
          </li>
          <li>
            <Link href="/admin/enrollments" className="hover:underline">
              الاشتراكات والدفع
            </Link>
          </li>
        </ul>
      </div>

      <section aria-label="الأقساط" className={section}>
        <h2 className="text-lg font-bold">الدفع على أقساط</h2>
        <p className="text-sm text-raed-green/70">
          القسط الأول يُدفع عند الاشتراك بالإيصال ويفعّل الاشتراك، والباقي في مواعيده. المبالغ تُحسب
          في الخادم من مبلغ الاشتراك بعد الخصم، والأخير يمتص فرق التقريب. تغيير نموذج لا يمس
          اشتراكًا قائمًا.
        </p>
        <InstallmentsForm action={saveInstallmentsAction} value={view.installments} />
      </section>

      <section aria-label="نماذج التقسيط" className={section}>
        <h2 className="text-lg font-bold">نماذج التقسيط</h2>
        <p className="text-sm text-raed-green/70">
          نماذج تختارها الإدارة (مثل ٥٠/٥٠ أو ٤٠/٣٠/٣٠). لا تُعدَّل النسب بعد الإنشاء؛ أوقف النموذج
          وأنشئ غيره. المعاينة على خطة بسعر{' '}
          <span className="tabular-nums">{formatEgp(samplePrice)}</span>.
        </p>
        {view.schemes.length === 0 ? (
          <EmptyState align="start">
            لا نماذج بعد. أضف نموذجًا ثم افتح الأقساط من الأعلى.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {view.schemes.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-raed-green/10 p-4"
              >
                <div>
                  <p className="font-bold">
                    {s.name}{' '}
                    <span className="text-sm font-normal text-raed-green/70">
                      · {s.isActive ? 'مفعّل' : 'موقوف'}
                    </span>
                  </p>
                  <p className="text-sm text-raed-green/70">
                    {splitInstallments(samplePrice, s.percents, s.intervalDays)
                      .map((p) => formatEgp(p.amount))
                      .join(' ← ')}{' '}
                    · كل <span className="tabular-nums">{s.intervalDays}</span> يومًا
                  </p>
                </div>
                <AdminActionForm
                  action={setSchemeActiveAction}
                  hidden={{ id: s.id, active: s.isActive ? 'false' : 'true' }}
                  label={s.isActive ? 'إيقاف' : 'تفعيل'}
                  tone="neutral"
                />
              </li>
            ))}
          </ul>
        )}
        <h3 className="pt-2 font-bold">نموذج جديد</h3>
        <SchemeForm action={createSchemeAction} />
      </section>

      <section aria-label="أجر المدرب والمشرف" className={section}>
        <h2 className="text-lg font-bold">أجر المدرب والمشرف</h2>
        <p className="text-sm text-raed-green/70">
          خاصة بالإدارة (لا تظهر لولي الأمر ولا للزائر) وتدخل في هامش كل خطة أدناه. القيم الحالية
          تقدير للتجربة. المقترح من البحث السوقي: مدرب{' '}
          <span className="tabular-nums">{formatEgp(120)}</span> وإشراف{' '}
          <span className="tabular-nums">{formatEgp(40)}</span> للجلسة (التفاصيل في
          docs/finance-benchmarks.md).
        </p>
        <CostsForm action={saveCostsAction} value={view.costs} />

        <h3 className="pt-2 font-bold">هامش كل خطة بهذه القيم</h3>
        {!plans ? (
          <LoadError what="الخطط" />
        ) : plans.length === 0 ? (
          <EmptyState align="start">لا خطط بعد.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-start text-sm">
              <thead>
                <tr className="border-b border-raed-green/10 text-raed-green/70">
                  <th className="py-2 pe-3 text-start font-semibold">الخطة</th>
                  <th className="py-2 pe-3 text-start font-semibold">السعر</th>
                  <th className="py-2 pe-3 text-start font-semibold">تكلفة الجلسات</th>
                  <th className="py-2 pe-3 text-start font-semibold">الهامش</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((p) => {
                  const m = planMargin(p.priceTotal, p.sessionsCount, view.costs);
                  return (
                    <tr key={p.id} className="border-b border-raed-green/5">
                      <td className="py-2 pe-3">
                        {p.programName} · {p.name}
                        {p.isActive ? '' : ' (موقوفة)'}
                      </td>
                      <td className="py-2 pe-3 tabular-nums">{formatEgp(p.priceTotal)}</td>
                      <td className="py-2 pe-3 tabular-nums">{formatEgp(m.cost)}</td>
                      <td className="py-2 pe-3 tabular-nums">
                        {formatEgp(m.margin)} ({m.marginPct}%)
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-raed-green/70">
          الهامش قبل رسوم البوابة وتكلفة الإدارة والتسويق. الافتراضي المبدئي:{' '}
          {formatEgp(DEFAULT_COSTS.trainerSessionRate)} +{' '}
          {formatEgp(DEFAULT_COSTS.supervisorSessionRate)}.
        </p>
      </section>

      <section aria-label="بوابة الدفع" className={section}>
        <h2 className="text-lg font-bold">بوابة الدفع (XPay)</h2>
        <p className="text-sm text-raed-green/70">
          الربط مجهّز لكنه <strong>غير مفعّل</strong>: يبقى مزوّد الدفع «تحويل وإيصال» حتى تقرر
          التفعيل. التقسيط عبر فاليو وبطاقات البنوك تتولاه XPay نفسها خارج المنصة، أما أقساط المنصة
          أعلاه فتحددها الإدارة.
        </p>
        <ul className="space-y-1 text-sm">
          <li>
            المفتاح السري <code dir="ltr">XPAY_SECRET_KEY</code>:{' '}
            <strong>{view.gateway.secretKey ? 'موجود في البيئة' : 'غير موجود'}</strong>
          </li>
          <li>
            سر الويبهوك <code dir="ltr">XPAY_WEBHOOK_SECRET</code>:{' '}
            <strong>{view.gateway.webhookSecret ? 'موجود في البيئة' : 'غير موجود'}</strong>
          </li>
          <li>
            رابط الويبهوك لتضعه في لوحة XPay: <code dir="ltr">/api/webhooks/xpay</code> على نطاق
            الموقع
          </li>
          <li>
            الحالة:{' '}
            <strong>
              {view.payments.provider === 'xpay' && gatewayReady
                ? 'مفعّل'
                : 'غير مفعّل (التحويل اليدوي يعمل)'}
            </strong>
          </li>
        </ul>
        <p className="text-xs text-raed-green/70">
          المفاتيح تُضاف في إعدادات Vercel فقط ولا تُخزَّن في قاعدة البيانات ولا تُعرض هنا.
        </p>
        <PaymentsForm action={savePaymentsAction} value={view.payments} />
      </section>
    </div>
  );
}
