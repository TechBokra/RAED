import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ProgressView } from '@/components/progress/ProgressView';
import { LoadError } from '@/components/ui/PageStates';
import { getChildName, getChildProgress } from '@/data/student/child-progress';
import { firstName } from '@/lib/format';
import { isUuid } from '@/lib/ids';

export const metadata: Metadata = { title: 'تقدّم الطالب | رائد' };

export default async function InstructorChildProgressPage({
  params,
}: {
  params: Promise<{ childId: string }>;
}) {
  const { childId } = await params;
  if (!isUuid(childId)) notFound();
  const [name, progress] = await Promise.all([getChildName(childId), getChildProgress(childId)]);
  if (!name) notFound();
  if (!progress) return <LoadError what="تقدّم الطالب" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">تقدّم {firstName(name)}</h1>
      </div>
      <ProgressView progress={progress} audience="adult" />
    </div>
  );
}
