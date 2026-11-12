import type { Metadata } from 'next';

import { WeeklyReportView } from '@/components/reports/WeeklyReportView';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getWeeklyReports } from '@/data/messages/weekly-reports';

export const metadata: Metadata = { title: 'التقارير الأسبوعية | رائد' };

export default async function GuardianReportsPage() {
  const reports = await getWeeklyReports('guardian');
  if (!reports) return <LoadError what="التقارير الأسبوعية" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">التقارير الأسبوعية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          ملخص كل أسبوع (من السبت إلى الجمعة) عن جلسات ابنك وتحدياته ونقاطه، بعد مراجعة المدرب.
        </p>
      </div>
      {reports.length === 0 ? (
        <EmptyState>لا تقارير منشورة بعد. يصلك أول تقرير بعد أول أسبوع من الجلسات.</EmptyState>
      ) : (
        reports.map((r) => <WeeklyReportView key={r.id} report={r} />)
      )}
    </div>
  );
}
