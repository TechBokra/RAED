import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';

import {
  promoteInstructorAction,
  recordChildProtectionModuleAction,
  recordTrainerStepAction,
  reviewProfileRequestAction,
  setAccreditationAction,
  setInstructorStatusAction,
} from '@/actions/admin/instructors';
import { createUserAction } from '@/actions/admin/users';
import { AddInstructorForm } from '@/components/admin/AddInstructorForm';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { DecisionForm } from '@/components/admin/DecisionForm';
import { PromoteInstructorForm } from '@/components/admin/PromoteInstructorForm';
import { TrainerStepForm } from '@/components/admin/TrainerStepForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import {
  getInstructorsAdmin,
  type InstructorRow,
  type ProfileRequestRow,
} from '@/data/admin/instructors';
import { hasPermission, requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { isCharterCurrent } from '@/lib/instructor/charter';
import {
  PASS_SCORE,
  PIPELINE_STATUS_LABELS,
  PIPELINE_STEPS,
  pipelineProgress,
} from '@/lib/instructor/pipeline';
import { transformedImageUrl } from '@/lib/integrations/cloudinary-url';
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
        <section className="space-y-4 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h2 className="font-bold">إضافة مدرب</h2>
          <div className="space-y-2">
            <h3 className="text-sm font-bold">١) مدرب جديد (ننشئ له حسابًا الآن)</h3>
            <AddInstructorForm action={createUserAction} />
          </div>
          <div className="space-y-2 border-t border-raed-green/10 pt-4">
            <h3 className="text-sm font-bold">٢) من تقدّم بنفسه</h3>
            <p className="text-sm text-raed-green/80">
              رابط التقديم العام:{' '}
              <a
                href="/become-a-trainer"
                className="font-bold text-raed-orange-deep hover:underline"
                dir="ltr"
              >
                /become-a-trainer
              </a>{' '}
              (موجود في تذييل الموقع). طلباته تصلك في{' '}
              <Link
                href="/admin/join-requests"
                className="font-bold text-raed-orange-deep hover:underline"
              >
                طلبات المدربين
              </Link>{' '}
              لتقبلها فيُنشأ حسابه تلقائيًا.
            </p>
          </div>
          <details className="border-t border-raed-green/10 pt-4">
            <summary className="cursor-pointer text-sm font-bold">
              ٣) ترقية حساب ولي أمر موجود (بلا أبناء)
            </summary>
            <div className="mt-3">
              <PromoteInstructorForm
                action={promoteInstructorAction}
                candidates={data.candidates}
              />
            </div>
          </details>
        </section>
      ) : null}

      <ProfileRequests requests={data.profileRequests} canWrite={canWrite} />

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
                    {STATUS_LABELS[i.status] ?? i.status} ·{' '}
                    {i.profileApproved
                      ? 'ملفه العام معتمد'
                      : 'ملفه العام غير معتمد (لا يظهر للزوار)'}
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
                  مدرب سابق لمسار الاعتماد: لا مراحل عليه. ميثاق السلوك:{' '}
                  {isCharterCurrent(i.charter) ? 'موقّع' : 'لم يوقّع بعد'}.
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
      <div className="mt-3 space-y-2 rounded-lg bg-raed-sand/40 p-3 text-sm">
        <p className="font-semibold">حماية الطفل (شرط اجتياز التدريب المشترك)</p>
        <p>
          ميثاق السلوك:{' '}
          {isCharterCurrent(i.charter) && i.charter.signedAt
            ? `موقّع ${formatCairoDateTime(i.charter.signedAt)}`
            : 'لم يوقّع'}
        </p>
        <p>
          وحدة حماية الطفل:{' '}
          {i.charter.moduleCompletedAt
            ? `أُتمّت ${formatCairoDateTime(i.charter.moduleCompletedAt)}`
            : 'لم تُسجَّل'}
        </p>
        {canWrite && !i.pipelineExempt ? (
          <AdminActionForm
            action={recordChildProtectionModuleAction}
            hidden={{ instructorId: i.id, done: i.charter.moduleCompletedAt ? 'false' : 'true' }}
            label={i.charter.moduleCompletedAt ? 'إلغاء تسجيل الوحدة' : 'تسجيل إتمام الوحدة'}
            tone={i.charter.moduleCompletedAt ? 'neutral' : 'primary'}
          />
        ) : null}
      </div>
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

function ProfileRequests({
  requests,
  canWrite,
}: {
  requests: ProfileRequestRow[];
  canWrite: boolean;
}) {
  return (
    <section aria-label="ملفات بانتظار المراجعة" className="space-y-3">
      <h2 className="text-lg font-bold">
        ملفات عامة بانتظار المراجعة{' '}
        <span className="tabular-nums text-raed-green/70">({requests.length})</span>
      </h2>
      {requests.length === 0 ? (
        <EmptyState align="start">لا ملفات بانتظار المراجعة.</EmptyState>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => (
            <li
              key={r.id}
              className="grid gap-4 rounded-2xl border border-raed-orange/30 bg-white p-5 sm:grid-cols-[6rem_1fr]"
            >
              <div className="relative h-24 w-24 overflow-hidden rounded-full border border-raed-green/15 bg-raed-sand/40">
                {(r.avatarUrl ?? r.currentAvatarUrl) ? (
                  <Image
                    src={transformedImageUrl((r.avatarUrl ?? r.currentAvatarUrl) as string, {
                      width: 240,
                      ratio: '1:1',
                      fit: 'fill',
                    })}
                    alt={`صورة ${r.instructorName}`}
                    fill
                    unoptimized
                    sizes="6rem"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="space-y-3">
                <div>
                  <h3 className="font-bold">
                    {r.instructorName}{' '}
                    <span className="text-xs font-normal text-raed-green/70">
                      · {r.isFirstProfile ? 'أول ملف' : 'تعديل على ملف معتمد'} ·{' '}
                      {formatCairoDateTime(r.createdAt)}
                    </span>
                  </h3>
                  <p className="mt-1 text-xs text-raed-green/70">
                    {r.avatarUrl ? 'صورة جديدة مرفقة' : 'بالصورة المعتمدة نفسها'} · خبرة{' '}
                    <span className="tabular-nums">{r.yearsExperience}</span> سنة
                  </p>
                </div>
                <p className="whitespace-pre-line text-sm leading-relaxed">{r.bio}</p>
                <ul className="flex flex-wrap gap-2" aria-label="التخصصات">
                  {r.specialties.map((s) => (
                    <li
                      key={s}
                      className="rounded-full bg-raed-sand px-3 py-1 text-xs font-semibold"
                    >
                      {s}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-raed-green/70">
                  تحقق أن النص بلا أرقام تواصل ولا روابط، وأن الصورة لائقة وللمدرب نفسه، وأن
                  الادعاءات (خبرة، شهادات) يمكن إثباتها من مستنداته.
                </p>
                {canWrite ? (
                  <DecisionForm
                    action={reviewProfileRequestAction}
                    hidden={{ requestId: r.id }}
                    noteLabel="سبب الرفض (إلزامي عند الرفض ويصل المدرب)"
                    approveLabel="اعتماد ونشر"
                    rejectLabel="رفض مع السبب"
                    confirmApprove="اعتماد هذا الملف؟ سيظهر للزوار إن كان المدرب مفعّلًا."
                  />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
