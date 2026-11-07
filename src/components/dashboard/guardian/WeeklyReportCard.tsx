import { CheckCircle2, FileText, XCircle } from 'lucide-react';

import type { WeeklyReportData } from './types';

export interface WeeklyReportCardProps {
  report?: WeeklyReportData | null;
}

function formatCairoDate(isoString: string): string {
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
    }).format(date);
  } catch {
    return isoString;
  }
}

export function WeeklyReportCard({ report }: WeeklyReportCardProps) {
  if (!report) {
    return (
      <section
        aria-labelledby="weekly-report-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="weekly-report-heading" className="text-lg font-bold text-raed-green">
            التقرير الأسبوعي
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لا تقارير بعد</p>
        </div>
      </section>
    );
  }

  const formattedDate = formatCairoDate(report.sessionDate);

  return (
    <section
      aria-labelledby="weekly-report-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id="weekly-report-heading" className="text-lg font-bold text-raed-green">
            تقرير الجلسة
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-raed-green/80">
            <span className="tabular-nums">{formattedDate}</span>
            <span className="text-raed-green/70" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              {report.attended ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-raed-green" aria-hidden="true" />
                  <span className="text-raed-green">حضر الجلسة</span>
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-raed-orange" aria-hidden="true" />
                  <span className="text-raed-orange">لم يحضر</span>
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-raed-green/70">
            المهارة المستهدفة
          </h3>
          <p className="mt-1 text-base font-medium text-raed-green">{report.skillLearned}</p>
        </div>

        {report.summary ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-raed-green/70">
              ملخص المدرب
            </h3>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-raed-green/85">
              {report.summary}
            </p>
          </div>
        ) : null}

        {report.adaptationNote || report.adaptationReason ? (
          <div className="rounded-xl bg-raed-sand/50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-raed-green/70">
              كُيِّفت الجلسة لطفلك
            </h3>
            {report.adaptationReason ? (
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-raed-green/85">
                {report.adaptationReason}
              </p>
            ) : null}
            {report.adaptationNote ? (
              <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-raed-green/85">
                {report.adaptationNote}
              </p>
            ) : null}
          </div>
        ) : null}

        {report.homeRecommendation ? (
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-raed-green/70">
              توصية للمنزل
            </h3>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-raed-green/85">
              {report.homeRecommendation}
            </p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
