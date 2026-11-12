import type { Metadata } from 'next';

import { setPlanActiveAction, updatePlanPriceAction } from '@/actions/admin/curriculum';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { PlanPriceForm } from '@/components/admin/PlanPriceForm';
import { ProgramPicker } from '@/components/admin/ProgramPicker';
import { LoadError } from '@/components/ui/PageStates';
import { getCurriculumOverview } from '@/data/admin/curriculum';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { formatEgp } from '@/lib/format';

export const metadata: Metadata = { title: 'الخطط والأسعار | إدارة رائد' };

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ program?: string }>;
}) {
  await requirePermission('canManageContent');
  const [data, canWrite] = await Promise.all([
    getCurriculumOverview((await searchParams).program),
    hasPermission('canManageContent'),
  ]);

  if (!data) {
    return <LoadError what="الخطط" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الخطط والأسعار</h1>
        <p className="mt-1 text-sm text-raed-green/70">{data.programName}</p>
        <p className="mt-2 text-sm text-raed-green/70">
          تُفعَّل الخطة فقط بعد اعتماد كل جلساتها. التفعيل يفتح الاشتراك لأولياء الأمور.
        </p>
      </div>

      <ProgramPicker basePath="/admin/plans" programs={data.programs} current={data.programSlug} />

      <ul className="space-y-4">
        {data.plans.map((p) => {
          const ready = p.approvedInRange >= p.sessionsCount;
          const reason =
            !p.isActive && !ready
              ? `لم تكتمل الجلسات المعتمدة: ${p.approvedInRange} من ${p.sessionsCount}`
              : undefined;
          return (
            <li
              key={p.id}
              className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold">{p.name}</h2>
                  <p className="mt-1 text-sm text-raed-green/70">
                    <span className="tabular-nums">{p.sessionsCount}</span> جلسة ·{' '}
                    <span className="tabular-nums">{p.durationMonths}</span> أشهر ·{' '}
                    <span className="tabular-nums">{formatEgp(p.priceTotal)}</span> ·{' '}
                    {p.isActive ? 'مفعّلة' : 'غير مفعّلة'}
                  </p>
                  <p className="mt-1 text-sm text-raed-green/70">
                    الجلسات المعتمدة ضمن الخطة:{' '}
                    <span className="tabular-nums">
                      {p.approvedInRange} من {p.sessionsCount}
                    </span>
                  </p>
                </div>
                {canWrite ? (
                  p.isActive ? (
                    <AdminActionForm
                      action={setPlanActiveAction}
                      hidden={{ planId: p.id, active: 'false' }}
                      label="إيقاف الخطة"
                      tone="neutral"
                      confirmMessage="إيقاف الخطة؟ لن يستطيع أحد الاشتراك فيها بعد الآن (الاشتراكات القائمة لا تتأثر)."
                    />
                  ) : (
                    <AdminActionForm
                      action={setPlanActiveAction}
                      hidden={{ planId: p.id, active: 'true' }}
                      label="تفعيل الخطة"
                      confirmMessage="تفعيل الخطة؟ سيصبح الاشتراك فيها متاحًا لأولياء الأمور."
                      {...(reason ? { disabledReason: reason } : {})}
                    />
                  )
                ) : null}
              </div>
              {canWrite ? (
                <PlanPriceForm
                  action={updatePlanPriceAction}
                  planId={p.id}
                  currentPrice={p.priceTotal}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
