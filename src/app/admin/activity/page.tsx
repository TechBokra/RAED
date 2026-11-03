import type { Metadata } from 'next';
import { getRecentActivity } from '@/data/admin-activity';
import { requirePermission } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';
import { ENTITY_LABELS, FIELD_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'سجل القرارات | إدارة رائد' };

export default async function ActivityPage() {
  await requirePermission('canViewReports');
  const rows = await getRecentActivity();

  if (!rows) {
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
        تعذّر تحميل السجل الآن. حدّث الصفحة بعد قليل.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">سجل القرارات</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          كل تغيير في المنهج والخطط والاشتراكات والمستخدمين يُسجَّل تلقائيًا: من فعله وماذا تغيّر.
        </p>
      </div>
      {rows.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
          لا قرارات مسجّلة بعد.
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li
              key={r.id}
              className="rounded-xl border border-raed-green/10 bg-white px-4 py-3 text-sm"
            >
              <p className="font-semibold">
                {r.actorName} · {ENTITY_LABELS[r.entity] ?? r.entity}
              </p>
              <p className="text-raed-green/70">{formatCairoDateTime(r.at)}</p>
              <ul className="mt-1 space-y-0.5">
                {r.changes.map((c) => (
                  <li key={c.field}>
                    {FIELD_LABELS[c.field] ?? c.field}: {c.from} ← {c.to}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
