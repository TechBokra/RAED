import type { Metadata } from 'next';
import Link from 'next/link';

import { publishWeeklyReportAction } from '@/actions/weekly-reports';
import { PublishReportForm } from '@/components/forms/PublishReportForm';
import { WeeklyReportView } from '@/components/reports/WeeklyReportView';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getWeeklyReports } from '@/data/messages/weekly-reports';

export const metadata: Metadata = { title: 'التقارير الأسبوعية | رائد' };

export default async function InstructorReportsPage() {
  const reports = await getWeeklyReports('instructor');
  if (!reports) return <LoadError what="التقارير الأسبوعية" />;

  const drafts = reports.filter((r) => r.status === 'draft');
  const published = reports.filter((r) => r.status === 'published').slice(0, 20);

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/instructor"
          className="text-sm font-semibold text-raed-orange-deep hover:underline"
        >
          ← جلساتي
        </Link>
        <h1 className="mt-2 text-2xl font-bold">التقارير الأسبوعية لطلابك</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          يولّد النظام المسودات تلقائيًا كل سبت من تقارير جلساتك ونشاط الطفل. راجعها وأضف توصيتك ثم
          انشرها لولي الأمر.
        </p>
      </div>

      <section aria-label="بانتظار مراجعتك" className="space-y-4">
        <h2 className="text-lg font-bold">بانتظار مراجعتك ({drafts.length})</h2>
        {drafts.length === 0 ? (
          <EmptyState align="start">لا مسودات الآن.</EmptyState>
        ) : (
          drafts.map((r) => (
            <WeeklyReportView key={r.id} report={r}>
              <PublishReportForm action={publishWeeklyReportAction} reportId={r.id} />
            </WeeklyReportView>
          ))
        )}
      </section>

      {published.length > 0 ? (
        <section aria-label="المنشورة" className="space-y-4">
          <h2 className="text-lg font-bold">المنشورة مؤخرًا</h2>
          {published.map((r) => (
            <WeeklyReportView key={r.id} report={r} />
          ))}
        </section>
      ) : null}
    </div>
  );
}
