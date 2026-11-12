import type { Metadata } from 'next';

import { generateWeeklyReportsAction, publishWeeklyReportAction } from '@/actions/weekly-reports';
import { AdminActionForm } from '@/components/admin/AdminActionForm';
import { PublishReportForm } from '@/components/forms/PublishReportForm';
import { WeeklyReportView } from '@/components/reports/WeeklyReportView';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getWeeklyReports } from '@/data/messages/weekly-reports';
import { requirePermission } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'التقارير الأسبوعية | إدارة رائد' };

export default async function AdminReportsPage() {
  await requirePermission('canViewReports');
  const reports = await getWeeklyReports('admin');
  if (!reports) return <LoadError what="التقارير الأسبوعية" />;

  const drafts = reports.filter((r) => r.status === 'draft');
  const published = reports.filter((r) => r.status === 'published').slice(0, 30);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">التقارير الأسبوعية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {drafts.length} مسودة بانتظار مراجعة المدربين. يمكنك نشر مسودة تأخر مدربها (يلزم صلاحية
          إدارة المستخدمين).
        </p>
        <div className="mt-3">
          <AdminActionForm
            action={generateWeeklyReportsAction}
            hidden={{}}
            label="توليد مسودات الأسبوع الماضي الآن"
            tone="neutral"
          />
        </div>
      </div>
      <section aria-label="المسودات" className="space-y-4">
        {drafts.length === 0 ? (
          <EmptyState align="start">لا مسودات.</EmptyState>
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
