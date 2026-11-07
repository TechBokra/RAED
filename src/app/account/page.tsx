import type { Metadata } from 'next';
import Link from 'next/link';

import { createStudentAccountAction, resetStudentPasswordAction } from '@/actions/student-accounts';
import {
  ChildrenList,
  EnrollmentCard,
  UpcomingSessionCard,
  WeeklyReportCard,
} from '@/components/dashboard/guardian';
import { StudentAccountPanel } from '@/components/forms/StudentAccountPanel';
import { MeasurementCard } from '@/components/measurement/MeasurementCard';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getFeatureFlags } from '@/data/feature-flags';
import { getGuardianDashboard } from '@/data/guardian-dashboard';
import { getCurrentProfile } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'لوحة ولي الأمر | رائد' };

export default async function AccountPage() {
  const [data, flags, me] = await Promise.all([
    getGuardianDashboard(),
    getFeatureFlags(),
    getCurrentProfile(),
  ]);
  // «مستخدم» راشد بمسار مستقل: ملفه ملفه هو، فلا أبناء ولا حسابات دخول ولا ربط.
  const independent = me?.role === 'member';

  if (!data) {
    return <LoadError what="بياناتك" />;
  }

  const open = data.enrollments.filter((e) => e.status !== 'cancelled' && e.status !== 'completed');
  const enrolledChildIds = new Set(open.map((e) => e.childId));
  const childrenToEnroll = data.children.filter((c) => !enrolledChildIds.has(c.id));
  const measured = data.enrollments.filter(
    (e) => e.status === 'active' || e.status === 'completed',
  );
  const awaitingPayment = open.filter(
    (e) => e.status === 'pending_payment' || e.status === 'awaiting_verification',
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">أهلًا بك</h1>
        {independent ? (
          <Link
            href="/student"
            className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
          >
            لوحة التدريب والتحديات
          </Link>
        ) : null}
        <Link
          href="/account/workshops"
          className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
        >
          حجوزات الورش
        </Link>
        {data.enrollments.length > 0 ? (
          <Link
            href="/account/sessions"
            className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
          >
            كل الجلسات: تغيير موعد، تقييم، بلاغ
          </Link>
        ) : null}
        {data.enrollments.length > 0 && flags['messages.parent_trainer'] ? (
          <Link
            href="/account/messages"
            className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
          >
            التواصل مع المدرب
          </Link>
        ) : null}
        {flags['members.signup_open'] && !independent ? (
          <Link
            href="/account/link"
            className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
          >
            ربط حساب ابن سجّل بنفسه
          </Link>
        ) : null}
        {data.enrollments.length > 0 ? (
          <Link
            href="/account/reports"
            className="rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
          >
            التقارير الأسبوعية
          </Link>
        ) : null}
      </div>

      {independent ? null : (
        <ChildrenList childrenList={data.children} addChildHref="/account/children/new" />
      )}

      {data.enrollments.length > 0 ? (
        <section
          aria-label={independent ? 'تقدّمي' : 'تقدّم أبنائك'}
          className="rounded-2xl border border-raed-green/10 bg-white p-5"
        >
          <h2 className="text-lg font-bold">{independent ? 'تقدّمي' : 'تقدّم أبنائك'}</h2>
          <p className="mt-1 text-sm text-raed-green/70">
            الجلسات والتحديات والنقاط والشارات في صفحة واحدة لكل ابن.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.children
              .filter((c) => data.enrollments.some((e) => e.childId === c.id))
              .map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/account/progress/${c.id}`}
                    className="inline-block rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
                  >
                    {c.fullName}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      {data.children.length > 0 ? (
        <section
          aria-label={independent ? 'التعريف بي' : 'التعريف بأبنائك'}
          className="rounded-2xl border border-raed-green/10 bg-white p-5"
        >
          <h2 className="text-lg font-bold">
            {independent ? 'تعريفنا بك (مجانًا)' : 'تعريفنا بابنك (مجانًا)'}
          </h2>
          <p className="mt-1 text-sm text-raed-green/70">
            {independent
              ? 'استبيان قصير وجلسة تعريفية مجانية مع مدرب، ليبدأ المدرب وهو يعرفك.'
              : 'استبيان قصير وجلسة تعريفية مجانية مع مدرب، ليبدأ المدرب وهو يعرف ابنك.'}
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {data.children.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/account/intake/${c.id}`}
                  className="inline-block rounded-xl border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
                >
                  {c.fullName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.reports.length > 0 ? (
        <section aria-label="تقارير الجلسات" className="space-y-4">
          <h2 className="text-lg font-bold">آخر تقارير الجلسات</h2>
          {data.reports.map((r) => (
            <WeeklyReportCard
              key={r.id}
              report={{
                id: r.id,
                sessionDate: r.sessionDate,
                attended: r.attended,
                skillLearned: r.skill,
                summary: r.summary,
                homeRecommendation: r.homeRecommendation,
                adaptationNote: r.adaptationNote,
                adaptationReason: r.adaptationReason,
              }}
            />
          ))}
        </section>
      ) : null}

      {data.children.length > 0 && !independent ? (
        <section aria-label="حسابات دخول الأبناء" className={`space-y-3 ${cardClass}`}>
          <h2 className="font-bold">حسابات دخول الأبناء</h2>
          <p className="text-sm text-raed-green/70">
            الطفل يدخل بحسابه الخاص ليرى تحدي اليوم ونقاطه وموعد جلسته. لا يرى المدفوعات ولا
            بياناتك.
          </p>
          {data.children.map((c) =>
            c.selfRegistered ? (
              <p key={c.id} className="rounded-xl bg-raed-cream/60 p-4 text-sm leading-7">
                <span className="font-semibold">{c.fullName}</span> سجّل حسابه بنفسه ويدخل ببريده.
                إن نسي كلمة المرور فمن «نسيت كلمة المرور» في صفحة الدخول.
              </p>
            ) : (
              <StudentAccountPanel
                key={c.id}
                childId={c.id}
                childName={c.fullName}
                hasAccount={c.hasAccount}
                createAction={createStudentAccountAction}
                resetAction={resetStudentPasswordAction}
              />
            ),
          )}
        </section>
      ) : null}

      {measured.map((e) => (
        <MeasurementCard key={e.id} enrollmentId={e.id} />
      ))}

      {childrenToEnroll.length > 0 || awaitingPayment.length > 0 ? (
        <section
          aria-label="الاشتراك"
          className="space-y-2 rounded-2xl border border-raed-green/10 bg-white p-6"
        >
          <h2 className="font-bold">الاشتراك</h2>
          <ul className="space-y-1.5 text-sm">
            {awaitingPayment.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/account/enrollments/${e.id}`}
                  className="font-bold text-raed-orange hover:underline"
                >
                  {e.status === 'pending_payment' ? 'أكمل الدفع' : 'متابعة حالة الدفع'} ·{' '}
                  {e.childName}
                </Link>
              </li>
            ))}
            {childrenToEnroll.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/account/enroll?child=${c.id}`}
                  className="font-bold text-raed-orange hover:underline"
                >
                  اشتراك جديد لـ {c.fullName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {open.length === 0 ? (
        <div className="grid gap-6 md:grid-cols-2">
          <EnrollmentCard enrollment={null} />
          <UpcomingSessionCard session={null} />
        </div>
      ) : (
        open.map((e) => (
          <section key={e.id} aria-label={`اشتراك ${e.childName}`} className="space-y-4">
            <h2 className="text-lg font-bold">
              {e.childName} · {e.planName}
            </h2>
            <div className="grid gap-6 md:grid-cols-2">
              <EnrollmentCard
                enrollment={{
                  id: e.id,
                  status: e.status,
                  completedSessions: e.completedSessions,
                  totalSessions: e.totalSessions,
                  packageName: e.planName,
                }}
              />
              <UpcomingSessionCard
                session={
                  e.nextSessionAt && e.nextSessionId
                    ? { id: e.nextSessionId, scheduledAt: e.nextSessionAt }
                    : null
                }
                {...(e.nextSessionId ? { sessionHref: `/session/${e.nextSessionId}` } : {})}
              />
            </div>
          </section>
        ))
      )}

      <p className="text-sm text-raed-green/70">
        <Link href="/account/privacy" className="font-semibold underline">
          الخصوصية وبياناتك
        </Link>{' '}
        — موافقاتك، وطلب نسخة من بياناتك أو حذفها.
      </p>
    </div>
  );
}
