import type { Metadata } from 'next';
import Link from 'next/link';

import { saveAvailabilityAction } from '@/actions/instructor';
import { AvailabilityForm } from '@/components/forms/AvailabilityForm';
import { LoadError } from '@/components/ui/PageStates';
import { getMyAvailability } from '@/data/instructor-dashboard';

export const metadata: Metadata = { title: 'أوقاتي المتاحة | رائد' };

export default async function InstructorAvailabilityPage() {
  const schedule = await getMyAvailability();
  if (!schedule) return <LoadError what="أوقاتك المتاحة" />;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">أوقاتي المتاحة</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          حدّد النوافذ التي تستطيع فيها إجراء الجلسات كل أسبوع (بتوقيت القاهرة). الجلسة 40 دقيقة،
          فالنافذة لا تقل عنها. الإدارة تستعين بها عند اختيار المدرب المناسب لموعد كل طفل. اترك
          الفترة فارغة إن لم تكن متاحًا.
        </p>
      </div>
      <AvailabilityForm action={saveAvailabilityAction} schedule={schedule} />
    </div>
  );
}
