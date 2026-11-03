import type { Metadata } from 'next';
import { ChildrenList, EnrollmentCard, UpcomingSessionCard } from '@/components/dashboard/guardian';
import { getGuardianDashboard } from '@/data/guardian-dashboard';

export const metadata: Metadata = { title: 'لوحة ولي الأمر | رائد' };

export default async function AccountPage() {
  const data = await getGuardianDashboard();

  if (!data) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل بياناتك الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  const open = data.enrollments.filter((e) => e.status !== 'cancelled' && e.status !== 'completed');

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">أهلًا بك</h1>

      <ChildrenList childrenList={data.children} addChildHref="/account/children/new" />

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
                session={e.nextSessionAt ? { id: e.id, scheduledAt: e.nextSessionAt } : null}
              />
            </div>
          </section>
        ))
      )}
    </div>
  );
}
