import { Calendar, Clock, FileText, User } from 'lucide-react';
import Link from 'next/link';

import { JoinSessionButton } from './JoinSessionButton';
import type { InstructorSessionItem } from './types';

export interface SessionsListProps {
  sessions?: InstructorSessionItem[] | null;
  onWriteReportHref?: (sessionId: string) => string;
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

export function SessionsList({ sessions, onWriteReportHref }: SessionsListProps) {
  if (!sessions || sessions.length === 0) {
    return (
      <section
        aria-labelledby="instructor-sessions-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Calendar className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="instructor-sessions-heading" className="text-lg font-bold text-raed-green">
            الجلسات التدريبية المجدولة
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا جلسات مجدولة بعد</p>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="instructor-sessions-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
    >
      <div className="border-b border-raed-green/10 pb-4">
        <h2 id="instructor-sessions-heading" className="text-lg font-bold text-raed-green">
          الجلسات التدريبية المجدولة
        </h2>
        <p className="mt-1 text-xs text-raed-green/70">
          جدول الجلسات الفردية القادمة مع المتدربين بتوقيت القاهرة
        </p>
      </div>

      <ul className="mt-4 divide-y divide-raed-green/10" role="list">
        {sessions.map((session) => {
          const formattedDate = formatCairoDateTime(session.scheduledAt);
          const reportHref = onWriteReportHref ? onWriteReportHref(session.id) : session.reportHref;

          return (
            <li
              key={session.id}
              className="flex flex-col gap-4 py-5 first:pt-3 last:pb-1 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="space-y-2">
                {/* اسم الطفل الأول فقط والفئة العمرية */}
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="flex items-center gap-1.5 font-bold text-raed-green">
                    <User className="h-4 w-4 text-raed-green/60" aria-hidden="true" />
                    <span>{session.childFirstName}</span>
                  </span>
                  <span className="text-raed-green/40" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-raed-green/70">{session.ageGroup}</span>
                </div>

                {/* رقم الجلسة وعنوانها */}
                <h3 className="text-base font-semibold text-raed-green">
                  <span>الجلسة </span>
                  <span className="tabular-nums">{session.sessionNumber}</span>
                  <span>: </span>
                  <span>{session.sessionTitle}</span>
                </h3>

                {/* موعد الجلسة بتوقيت القاهرة */}
                <div className="flex flex-wrap items-center gap-2 text-xs text-raed-green/80">
                  <span className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-raed-green/60" aria-hidden="true" />
                    <span className="tabular-nums">{formattedDate}</span>
                  </span>
                  <span className="text-raed-green/40" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-raed-green/70">بتوقيت القاهرة</span>
                </div>
              </div>

              {/* أزرار الإجراءات */}
              <div className="flex flex-wrap items-center gap-3 self-start lg:self-center">
                {reportHref ? (
                  <Link
                    href={reportHref}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-raed-green/20 bg-white px-3.5 py-2 text-xs font-semibold text-raed-green transition hover:bg-raed-sand/40 focus:outline-none focus:ring-2 focus:ring-raed-green/30"
                  >
                    <FileText className="h-3.5 w-3.5 text-raed-green/70" aria-hidden="true" />
                    <span>تقرير الجلسة</span>
                  </Link>
                ) : null}

                <JoinSessionButton size="sm" />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
