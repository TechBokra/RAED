import type { Metadata } from 'next';
import Link from 'next/link';

import { triageIncidentAction } from '@/actions/admin/safeguarding';
import { updateIncidentAction } from '@/actions/admin/support';
import { IncidentStatusForm } from '@/components/admin/IncidentStatusForm';
import { IncidentTriageForm } from '@/components/admin/IncidentTriageForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminIncidents } from '@/data/admin/support';
import { getSafeguardingConfig } from '@/data/sessions/safeguarding';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ROLE_BY_PARTY } from '@/lib/labels';
import { isOverdue, REFERRAL_LEVEL_INFO } from '@/lib/safeguarding/policy';
import { INCIDENT_CATEGORY_LABELS, INCIDENT_STATUS_LABELS } from '@/lib/session-support/schemas';

export const metadata: Metadata = { title: 'البلاغات | إدارة رائد' };

export default async function IncidentsPage() {
  await requirePermission('canManageIncidents');
  const [rows, config] = await Promise.all([getAdminIncidents(), getSafeguardingConfig()]);

  if (!rows) {
    return <LoadError what="البلاغات" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">البلاغات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          العاجلة أولًا. بلاغات سلامة الطفل والقلق النفسي عاجلة دائمًا. اتبع بروتوكول التصعيد، واكتب
          ملاحظة قبل الإغلاق. محتوى البلاغات سري: لا تنسخه خارج المنصة. دليل الدرجات وأرقام الطوارئ
          في{' '}
          <Link href="/admin/safeguarding" className="font-semibold underline">
            الحماية والخصوصية
          </Link>
          .
        </p>
      </div>

      {rows.length === 0 ? (
        <EmptyState>لا بلاغات حتى الآن.</EmptyState>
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
                  {config && isOverdue(i, config.escalationHours) ? (
                    <span className="rounded-full bg-red-100 px-3 py-0.5 text-xs font-bold text-red-800">
                      تجاوز مهلة {config.escalationHours} ساعات
                    </span>
                  ) : null}
                  {i.referralLevel ? (
                    <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold ring-1 ring-raed-green/20">
                      {REFERRAL_LEVEL_INFO[i.referralLevel].label}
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
                {i.handlerName || i.triagedByName || i.guardianInformedAt ? (
                  <p className="text-xs text-raed-green/70">
                    {i.handlerName ? `المسؤول: ${i.handlerName}` : ''}
                    {i.triagedByName && i.triagedAt
                      ? ` · قرّر: ${i.triagedByName} (${formatCairoDateTime(i.triagedAt)})`
                      : ''}
                    {i.guardianInformedAt
                      ? ` · أُبلغ ولي الأمر ${formatCairoDateTime(i.guardianInformedAt)}`
                      : ' · لم يُبلَّغ ولي الأمر'}
                  </p>
                ) : null}
                {i.referralNote ? (
                  <p className="whitespace-pre-wrap rounded-xl bg-white/70 p-3 text-xs">
                    {i.referralNote}
                  </p>
                ) : null}
                <div className="border-t border-raed-green/10 pt-3">
                  <IncidentTriageForm
                    action={triageIncidentAction}
                    incidentId={i.id}
                    currentLevel={i.referralLevel}
                    guardianInformed={i.guardianInformedAt !== null}
                  />
                </div>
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
