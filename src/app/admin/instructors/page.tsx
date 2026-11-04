import type { Metadata } from 'next';

import {
  promoteInstructorAction,
  recordTrainerStepAction,
  setAccreditationAction,
  setInstructorStatusAction,
} from '@/actions/admin-instructors';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { PromoteInstructorForm } from '@/components/admin/PromoteInstructorForm';
import { TrainerStepForm } from '@/components/admin/TrainerStepForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getInstructorsAdmin, type InstructorRow } from '@/data/admin-instructors';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import {
  PASS_SCORE,
  PIPELINE_STATUS_LABELS,
  PIPELINE_STEPS,
  pipelineProgress,
} from '@/lib/instructor/pipeline';
import { DOMAIN_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'المدربون | إدارة رائد' };

const STATUS_LABELS: Record<string, string> = {
  pending_training: 'بانتظار التدريب',
  pending_approval: 'بانتظار الاعتماد',
  active: 'مفعّل',
  suspended: 'موقوف',
};

/** مجالات الإطلاق وفئته (قرار MVP رقم 3). تُوسَّع لاحقًا بتوسّع المنهج. */
const LAUNCH_SLOTS = [
  { domain: 'psychological', ageBand: '6-9' },
  { domain: 'social', ageBand: '6-9' },
] as const;

export default async function InstructorsPage() {
  await requirePermission('canManageInstructors');
  const [data, canWrite] = await Promise.all([
    getInstructorsAdmin(),
    hasPermission('canManageInstructors'),
  ]);

  if (!data) {
    return <LoadError what="المدربين" />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">المدربون</h1>
        <p className="mt-2 text-sm text-raed-green/70">
          المسار: يقبل طلب الانضمام أو تضيفه هنا ← تسجّل نتائج مراحله الست بالترتيب (اكتمالها يرفعه
          إلى «بانتظار الاعتماد») ← تعتمده لمجالاته وفئاته ← تفعّله ← تعيّنه على اشتراك من صفحة
          الاشتراكات. لا اعتماد ولا تفعيل قبل اكتمال المراحل، ولا يُعيَّن مدرب غير معتمد لمجالات
          البرنامج. حد نجاح الاختبارين {PASS_SCORE}.
        </p>
      </div>

      {canWrite ? (
        <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h2 className="font-bold">إضافة مدرب</h2>
          <PromoteInstructorForm action={promoteInstructorAction} candidates={data.candidates} />
        </section>
      ) : null}

      {data.instructors.length === 0 ? (
        <EmptyState>لا مدربين بعد.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {data.instructors.map((i) => (
            <li
              key={i.id}
              className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold">{i.displayName}</h2>
                  <p className="text-sm text-raed-green/70">
                    {STATUS_LABELS[i.status] ?? i.status}
                  </p>
                </div>
                {canWrite ? (
                  i.status === 'active' ? (
                    <AdminActionForm
                      action={setInstructorStatusAction}
                      hidden={{ instructorId: i.id, status: 'suspended' }}
                      label="إيقاف"
                      tone="neutral"
                      confirmMessage="إيقاف المدرب؟ لن يُعيَّن لاشتراكات جديدة."
                    />
                  ) : (
                    <AdminActionForm
                      action={setInstructorStatusAction}
                      hidden={{ instructorId: i.id, status: 'active' }}
                      label="تفعيل المدرب"
                      confirmMessage="تفعيل المدرب؟ تأكد أنه اجتاز الاختبار والمقابلة والجلسة التجريبية."
                    />
                  )
                ) : null}
              </div>

              {i.pipelineExempt ? (
                <p className="text-xs text-raed-green/70">
                  مدرب سابق لمسار الاعتماد: لا مراحل عليه.
                </p>
              ) : (
                <PipelineSection instructor={i} canWrite={canWrite} />
              )}

              <div>
                <h3 className="mb-2 text-sm font-bold">الاعتمادات</h3>
                <ul className="space-y-2">
                  {LAUNCH_SLOTS.map((slot) => {
                    const approved = i.accreditations.some(
                      (a) =>
                        a.domain === slot.domain &&
                        a.ageBand === slot.ageBand &&
                        a.status === 'approved',
                    );
                    return (
                      <li
                        key={slot.domain}
                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                      >
                        <span>
                          {DOMAIN_LABELS[slot.domain]} ·{' '}
                          <span className="tabular-nums">{slot.ageBand}</span> سنوات ·{' '}
                          {approved ? 'معتمد' : 'غير معتمد'}
                        </span>
                        {canWrite ? (
                          <AdminActionForm
                            action={setAccreditationAction}
                            hidden={{
                              instructorId: i.id,
                              domain: slot.domain,
                              ageBand: slot.ageBand,
                              approve: approved ? 'false' : 'true',
                            }}
                            label={approved ? 'سحب الاعتماد' : 'اعتماد'}
                            tone={approved ? 'neutral' : 'primary'}
                          />
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PipelineSection({
  instructor: i,
  canWrite,
}: {
  instructor: InstructorRow;
  canWrite: boolean;
}) {
  const progress = pipelineProgress(i.pipeline);
  return (
    <details className="rounded-xl border border-raed-green/10 p-3" open={!progress.complete}>
      <summary className="cursor-pointer text-sm font-bold">
        مسار الاعتماد:{' '}
        <span className="tabular-nums">
          {progress.passed}/{progress.total}
        </span>
        {progress.next
          ? ` · التالي: ${PIPELINE_STEPS.find((s) => s.key === progress.next?.step)?.label}`
          : ' · اكتمل'}
      </summary>
      <ol className="mt-3 space-y-3">
        {PIPELINE_STEPS.map((def, idx) => {
          const st = i.pipeline[idx];
          if (!st) return null;
          return (
            <li key={def.key} className="space-y-2 rounded-lg bg-raed-sand/40 p-3">
              <p className="text-sm">
                <span className="font-semibold">{def.label}</span> ·{' '}
                {PIPELINE_STATUS_LABELS[st.status]}
                {st.score !== null ? ` (${st.score})` : ''}
                <span className="block text-xs text-raed-green/70">{def.hint}</span>
                {st.note ? <span className="block text-xs">ملاحظة: {st.note}</span> : null}
              </p>
              {canWrite ? (
                <TrainerStepForm
                  action={recordTrainerStepAction}
                  instructorId={i.id}
                  step={def.key}
                  label={def.label}
                  isTest={def.test}
                  current={{ status: st.status, score: st.score, note: st.note }}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
