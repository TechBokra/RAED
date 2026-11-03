import { Calendar, Clock, Video } from 'lucide-react';
import Link from 'next/link';

import type { StudentSessionData } from './types';

export interface NextSessionCardProps {
  session?: StudentSessionData | null;
  /** إن وُجد يصبح الزر رابطًا لصفحة الجلسة (التي تفتح الغرفة في نافذتها)، وإلا يبقى معطّلًا. */
  sessionHref?: string;
}

function formatCairoDateTime(isoString: string): string {
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) {
      return isoString;
    }
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo',
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return isoString;
  }
}

export function NextSessionCard({ session, sessionHref }: NextSessionCardProps) {
  if (!session) {
    return (
      <section
        aria-labelledby="student-next-session-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Calendar className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="student-next-session-heading" className="text-lg font-bold text-raed-green">
            جلستك القادمة
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا جلسات مجدولة بعد</p>
        </div>
      </section>
    );
  }

  const formattedDateTime = formatCairoDateTime(session.scheduledAt);

  return (
    <section
      aria-labelledby="student-next-session-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-xs md:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id="student-next-session-heading" className="text-lg font-bold text-raed-green">
            جلستك الفردية القادمة مع المدرب
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-raed-green/80">
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-raed-green/60" aria-hidden="true" />
              <span className="tabular-nums">{formattedDateTime}</span>
            </span>
            <span className="text-raed-green/40" aria-hidden="true">
              ·
            </span>
            <span className="text-xs text-raed-green/70">بتوقيت القاهرة</span>
            {session.instructorName ? (
              <>
                <span className="text-raed-green/40" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs text-raed-green/80">المدرب: {session.instructorName}</span>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <p className="text-xs text-raed-green/70 leading-relaxed max-w-md">
          تأكد من تواجدك في مكان هادئ واستعدادك قبل الموعد بدقائق قليلة لبدء جلستك الفردية الممتعة.
        </p>

        {/* زر الانضمام معطّل دائمًا بنص صريح ومفهوم */}
        {sessionHref ? (
          <Link
            href={sessionHref}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-green px-5 py-2.5 text-sm font-semibold text-white hover:bg-raed-green-light"
          >
            <Video className="h-4 w-4" aria-hidden="true" />
            <span>صفحة الجلسة</span>
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            title="الغرفة تُفتح قبل الموعد"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-green/40 px-5 py-2.5 text-sm font-semibold text-white cursor-not-allowed shadow-none"
          >
            <Video className="h-4 w-4" aria-hidden="true" />
            <span>الغرفة تُفتح قبل الموعد</span>
          </button>
        )}
      </div>
    </section>
  );
}
