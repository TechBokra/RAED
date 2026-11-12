import type { Metadata } from 'next';
import Link from 'next/link';

import {
  EnrollmentCard,
  FamilyMissionsCard,
  InviteFriendCard,
  UpcomingSessionCard,
  WeekDigestCard,
  WeeklyReportCard,
} from '@/components/dashboard/guardian';
import { LoadError } from '@/components/ui/PageStates';
import { getPendingRequestsCount } from '@/data/commerce/purchase-requests';
import { getGuardianDashboard } from '@/data/guardian/dashboard';
import { getFamilyMissions } from '@/data/guardian/family-missions';
import { getReferralSummary } from '@/data/guardian/referral';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { getCurrentProfile } from '@/lib/auth/session';
import { formatCairoWeekdayDateTime } from '@/lib/format';
import { buildDigest } from '@/lib/guardian/digest';
import { siteOrigin } from '@/lib/site/origin';

export const metadata: Metadata = { title: 'لوحة ولي الأمر | رائد' };

export default async function AccountPage() {
  const [data, flags, me] = await Promise.all([
    getGuardianDashboard(),
    getFeatureFlags(),
    getCurrentProfile(),
  ]);
  // «مستخدم» راشد بمسار مستقل: ملفه ملفه، فلا أبناء ولا طلبات.
  const independent = me?.role === 'member';

  if (!data) {
    return <LoadError what="بياناتك" />;
  }

  const pendingRequests =
    flags['requests.student_open'] && !independent ? await getPendingRequestsCount() : 0;
  // مهام الأسبوع تظهر حين يكون مسار الأسبوع مفتوحًا فقط؛ فشل قراءتها لا يُسقط اللوحة.
  const family = flags['engagement.weekly_path'] && !independent ? await getFamilyMissions() : null;
  const open = data.enrollments.filter((e) => e.status !== 'cancelled' && e.status !== 'completed');
  const enrolledChildIds = new Set(open.map((e) => e.childId));
  const childrenToEnroll = data.children.filter((c) => !enrolledChildIds.has(c.id));
  const awaitingPayment = open.filter(
    (e) => e.status === 'pending_payment' || e.status === 'awaiting_verification',
  );
  const latestReport = data.reports[0];
  const digest = independent
    ? []
    : buildDigest({
        enrollments: data.enrollments,
        latestReport: latestReport
          ? {
              sessionDate: latestReport.sessionDate,
              attended: latestReport.attended,
              skill: latestReport.skill,
              homeRecommendation: latestReport.homeRecommendation,
            }
          : null,
        formatWhen: formatCairoWeekdayDateTime,
      });
  // دعوة صديق لأولياء الأمور فقط (لا «مستخدم» راشد المسار)، وبمفتاحها؛ فشل القراءة لا يُسقط اللوحة.
  const referral =
    flags['growth.invite_friend'] && !independent && me?.role === 'guardian'
      ? await getReferralSummary()
      : null;
  const origin = referral ? await siteOrigin() : undefined;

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
      </div>

      <WeekDigestCard items={digest} />

      {pendingRequests > 0 ? (
        <Link
          href="/account/requests"
          className="flex items-center gap-3 rounded-2xl border border-raed-orange/40 bg-white p-4 font-bold transition hover:border-raed-orange"
        >
          <span className="rounded-full bg-raed-orange px-2.5 py-0.5 text-sm text-raed-green tabular-nums">
            {pendingRequests}
          </span>
          {pendingRequests === 1 ? 'طلب من ابنك ينتظر ردّك' : 'طلبات من أبنائك تنتظر ردّك'}
        </Link>
      ) : null}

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
                  className="font-bold text-raed-orange-deep hover:underline"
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
                  className="font-bold text-raed-orange-deep hover:underline"
                >
                  اشتراك جديد لـ {c.fullName}
                </Link>
              </li>
            ))}
          </ul>
          <p className="pt-1 text-xs text-raed-green/70">
            تعرف على الباقات من{' '}
            <Link href="/pricing" className="font-semibold underline">
              صفحة الباقات
            </Link>
            ، وتجد الورش القادمة في{' '}
            <Link href="/workshops" className="font-semibold underline">
              صفحة الورش
            </Link>
            .
          </p>
        </section>
      ) : null}

      {family && family.views.length > 0 ? (
        <FamilyMissionsCard items={family.views} goal={family.goal} />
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

      {latestReport ? (
        <section aria-label="آخر تقرير" className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">آخر تقرير جلسة</h2>
            <Link
              href="/account/reports"
              className="text-sm font-bold text-raed-orange-deep hover:underline"
            >
              كل التقارير
            </Link>
          </div>
          <WeeklyReportCard
            report={{
              id: latestReport.id,
              sessionDate: latestReport.sessionDate,
              attended: latestReport.attended,
              skillLearned: latestReport.skill,
              summary: latestReport.summary,
              homeRecommendation: latestReport.homeRecommendation,
              adaptationNote: latestReport.adaptationNote,
              adaptationReason: latestReport.adaptationReason,
            }}
          />
        </section>
      ) : null}

      {referral ? (
        <InviteFriendCard code={referral.code} invited={referral.invited} origin={origin} />
      ) : null}
    </div>
  );
}
