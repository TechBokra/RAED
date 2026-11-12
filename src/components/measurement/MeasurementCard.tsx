import { ClipboardList } from 'lucide-react';
import Link from 'next/link';

import { getMeasurementStatus } from '@/data/student/measurement';
import { POINT_LABELS } from '@/lib/measurement/schemas';

/**
 * بطاقة تنبيه تظهر فقط حين تكون نقطة قياس مفتوحة لمصدر المستخدم وبقيت بنود بلا إجابة.
 * لا تظهر شيئًا إن كان القياس مغلقًا (الحالة الافتراضية) أو لا صلة للمستخدم بالاشتراك.
 */
export async function MeasurementCard({ enrollmentId }: { enrollmentId: string }) {
  const points = await getMeasurementStatus(enrollmentId);
  const due = points.find((p) => p.open && p.total > 0 && p.answered < p.total);
  if (!due) return null;
  return (
    <Link
      href={`/measurement/${enrollmentId}`}
      className="flex items-center gap-3 rounded-2xl border border-raed-orange/40 bg-raed-orange-light p-4 font-bold transition hover:border-raed-orange"
    >
      <ClipboardList className="h-6 w-6 text-raed-orange-deep" aria-hidden="true" />
      <span>
        {POINT_LABELS[due.point]}: أسئلة قصيرة بانتظارك
        <span className="block text-sm font-normal text-raed-green/80">
          {due.answered} من {due.total} بند
        </span>
      </span>
    </Link>
  );
}
