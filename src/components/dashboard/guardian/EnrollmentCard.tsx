import { CreditCard } from 'lucide-react';

import type { EnrollmentData, EnrollmentStatus } from './types';

const STATUS_LABELS: Record<EnrollmentStatus, string> = {
  pending_payment: 'في انتظار الدفع',
  awaiting_verification: 'بانتظار تأكيد الإيصال',
  active: 'نشط',
  paused: 'موقوف',
  completed: 'مكتمل',
  cancelled: 'ملغى',
};

export interface EnrollmentCardProps {
  enrollment?: EnrollmentData | null;
}

export function EnrollmentCard({ enrollment }: EnrollmentCardProps) {
  if (!enrollment) {
    return (
      <section
        aria-labelledby="enrollment-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <CreditCard className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="enrollment-heading" className="text-lg font-bold text-raed-green">
            الاشتراك والباقة
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا اشتراك نشط</p>
        </div>
      </section>
    );
  }

  const statusText = STATUS_LABELS[enrollment.status] ?? enrollment.status;
  const percentage =
    enrollment.totalSessions > 0
      ? Math.min(
          100,
          Math.max(0, Math.round((enrollment.completedSessions / enrollment.totalSessions) * 100)),
        )
      : 0;

  return (
    <section
      aria-labelledby="enrollment-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id="enrollment-heading" className="text-lg font-bold text-raed-green">
            {enrollment.packageName || 'الاشتراك الحالي'}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-sm text-raed-green/80">
            <span>الحالة: {statusText}</span>
            <span className="text-raed-green/70" aria-hidden="true">
              ·
            </span>
            <span>
              الجلسات المكتملة:{' '}
              <span className="font-semibold tabular-nums text-raed-green">
                {enrollment.completedSessions}
              </span>{' '}
              من{' '}
              <span className="font-semibold tabular-nums text-raed-green">
                {enrollment.totalSessions}
              </span>
            </span>
          </div>
        </div>
        <div className="text-start sm:text-end">
          <span className="text-2xl font-bold tabular-nums text-raed-orange-deep">
            {percentage}%
          </span>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-raed-green/70 mb-2">
          <span>تقدم الجلسات</span>
          <span className="tabular-nums">
            {enrollment.completedSessions} / {enrollment.totalSessions} جلسة
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={enrollment.completedSessions}
          aria-valuemin={0}
          aria-valuemax={enrollment.totalSessions}
          className="h-2.5 w-full overflow-hidden rounded-full bg-raed-sand"
        >
          <div
            className="h-full rounded-full bg-raed-green transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </section>
  );
}
