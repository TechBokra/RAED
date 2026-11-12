import type { Metadata } from 'next';
import Link from 'next/link';

import { BadgeGallery } from '@/components/dashboard/student';
import { MeasurementCard } from '@/components/measurement/MeasurementCard';
import { ProgressView } from '@/components/progress/ProgressView';
import { LoadError } from '@/components/ui/PageStates';
import { getChildProgress, getOwnChildId } from '@/data/student/child-progress';
import { getStudentDashboard } from '@/data/student/student-dashboard';

export const metadata: Metadata = { title: 'تقدّمي | رائد' };

export default async function StudentProgressPage() {
  const child = await getOwnChildId();
  const [progress, dashboard] = child
    ? await Promise.all([getChildProgress(child.id), getStudentDashboard()])
    : [null, null];
  if (!child || !progress) return <LoadError what="تقدّمك" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← اليوم
        </Link>
        <h1 className="mt-2 text-2xl font-bold">تقدّمي يا {child.fullName.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-raed-green/70">كل خطوة تخطوها هنا تُحسب لك. واصل!</p>
      </div>
      {dashboard?.enrollmentIds.map((id) => (
        <MeasurementCard key={id} enrollmentId={id} />
      ))}
      <ProgressView progress={progress} audience="child" />
      {dashboard ? <BadgeGallery badges={dashboard.badges} /> : null}
    </div>
  );
}
