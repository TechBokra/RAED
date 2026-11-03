import type { Metadata } from 'next';
import { updateIncidentAction } from '@/actions/admin-support';
import { IncidentStatusForm } from '@/components/admin/IncidentStatusForm';
import { getAdminIncidents } from '@/data/admin-support';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_BY_PARTY } from '@/lib/labels';
import { INCIDENT_CATEGORY_LABELS, INCIDENT_STATUS_LABELS } from '@/lib/support/schemas';

export const metadata: Metadata = { title: 'البلاغات | إدارة رائد' };

export default async function IncidentsPage() {
  await requirePermission('canManageIncidents');
  const rows = await getAdminIncidents();

  if (!rows) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل البلاغات الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">البلاغات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          العاجلة أولًا. بلاغات سلامة الطفل والقلق النفسي عاجلة دائمًا. اتبع بروتوكول التصعيد، واكتب
          ملاحظة قبل الإغلاق. محتوى البلاغات سري: لا تنسخه خارج المنصة.
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا بلاغات حتى الآن.
        </p>
      ) : (
        <ul className="space-y-4">
          {rows.map((i) => {
            const urgentOpen = i.severity === 'urgent' && i.status !== 'resolved';
            return (
              <li
                key={i.id}
                className={`space-y-3 rounded-2xl border p-5 ${
                  urgentOpen ? 'border-red-300 bg-red-50' : 'border-raed-green/10 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  {i.severity === 'urgent' ? (
                    <span className="rounded-full bg-red-600 px-3 py-0.5 text-xs font-bold text-white">
                      عاجل
                    </span>
                  ) : null}
                  <span className="rounded-full bg-raed-sand px-3 py-0.5 text-xs font-semibold">
                    {INCIDENT_CATEGORY_LABELS[i.category] ?? i.category}
                  </span>
                  <span className="text-xs text-raed-green/70">
                    {INCIDENT_STATUS_LABELS[i.status] ?? i.status}
                  </span>
                </div>
                <p className="text-sm text-raed-green/70">
                  {i.childName} · الجلسة <span className="tabular-nums">{i.sessionPosition}</span>
                  {i.sessionAt ? ` (${formatCairoDateTime(i.sessionAt)})` : ''} · المُبلّغ:{' '}
                  {ROLE_BY_PARTY[i.reporterRole] ?? i.reporterRole} ·{' '}
                  {formatCairoDateTime(i.createdAt)}
                </p>
                <p className="whitespace-pre-wrap text-sm">{i.description}</p>
                <div className="border-t border-raed-green/10 pt-3">
                  <IncidentStatusForm
                    action={updateIncidentAction}
                    incidentId={i.id}
                    currentStatus={i.status}
                    currentNote={i.resolutionNote}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
