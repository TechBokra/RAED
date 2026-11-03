import type { Metadata } from 'next';
import {
  promoteInstructorAction,
  setAccreditationAction,
  setInstructorStatusAction,
} from '@/actions/admin-instructors';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { PromoteInstructorForm } from '@/components/admin/PromoteInstructorForm';
import { getInstructorsAdmin } from '@/data/admin-instructors';
import { hasPermission, requirePermission } from '@/lib/auth/session';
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
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل المدربين الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">المدربون</h1>
        <p className="mt-2 text-sm text-raed-green/70">
          المسار: المدرب يسجّل حسابًا عاديًا ← تضيفه هنا ← تعتمده لمجالاته وفئاته ← تفعّله ← تعيّنه
          على اشتراك من صفحة الاشتراكات. لا يُعيَّن مدرب غير معتمد لمجالات البرنامج.
        </p>
      </div>

      {canWrite ? (
        <section className="space-y-3 rounded-2xl border border-raed-green/10 bg-white p-5">
          <h2 className="font-bold">إضافة مدرب</h2>
          <PromoteInstructorForm action={promoteInstructorAction} candidates={data.candidates} />
        </section>
      ) : null}

      {data.instructors.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا مدربين بعد.
        </p>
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
