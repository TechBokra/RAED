import type { Metadata } from 'next';

import { setMessageHiddenAction } from '@/actions/messages';
import { HideMessageForm } from '@/components/forms/HideMessageForm';
import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getAdminMessages } from '@/data/messages/messages';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الرسائل | إدارة رائد' };

export default async function AdminMessagesPage() {
  await requirePermission('canViewReports');
  const rows = await getAdminMessages();
  if (!rows) return <LoadError what="الرسائل" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">مراجعة الرسائل</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          آخر رسائل المدربين للأطفال ومراسلات أولياء الأمور مع المدربين. الإخفاء (يلزم صلاحية إدارة
          المستخدمين) يزيل الرسالة عن أصحابها ويُسجَّل في سجل القرارات. فُعِّلت هذه الميزات من
          الإعدادات؛ أغلقها من هناك لإيقاف الإرسال.
        </p>
      </div>
      {rows.length === 0 ? (
        <EmptyState align="start">لا رسائل بعد.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li
              key={`${r.kind}-${r.id}`}
              className={`rounded-2xl border bg-white p-4 ${r.hidden ? 'border-red-200 opacity-70' : 'border-raed-green/10'}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-raed-green/70">
                <span className="font-bold">
                  {r.label} · {r.childName}
                  {r.hidden ? ' · مخفية' : ''}
                </span>
                <span>{formatCairoDateTime(r.createdAt)}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.body}</p>
              <div className="mt-3">
                <HideMessageForm
                  action={setMessageHiddenAction}
                  kind={r.kind}
                  id={r.id}
                  hidden={r.hidden}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
