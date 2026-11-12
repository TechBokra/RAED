import type { Metadata } from 'next';
import Link from 'next/link';

import { createStudentAccountAction, resetStudentPasswordAction } from '@/actions/student-accounts';
import { ChildrenList } from '@/components/dashboard/guardian';
import { StudentAccountPanel } from '@/components/forms/StudentAccountPanel';
import { MeasurementCard } from '@/components/measurement/MeasurementCard';
import { LoadError } from '@/components/ui/PageStates';
import { cardClass } from '@/components/ui/styles';
import { getGuardianDashboard } from '@/data/guardian/dashboard';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { getCurrentProfile } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'الأبناء | رائد' };

export default async function ChildrenPage() {
  const [data, flags, me] = await Promise.all([
    getGuardianDashboard(),
    getFeatureFlags(),
    getCurrentProfile(),
  ]);
  // «مستخدم» راشد بمسار مستقل: ملفه ملفه، فلا أبناء ولا حسابات دخول ولا ربط.
  const independent = me?.role === 'member';
  if (!data) return <LoadError what="بيانات الأبناء" />;

  const measured = data.enrollments.filter(
    (e) => e.status === 'active' || e.status === 'completed',
  );

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{independent ? 'ملفي' : 'الأبناء'}</h1>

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

      {flags['members.signup_open'] && !independent ? (
        <p className="text-sm text-raed-green/80">
          ابنك سجّل حسابه بنفسه؟{' '}
          <Link href="/account/link" className="font-bold text-raed-orange-deep hover:underline">
            اربط حسابه بكود
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}
