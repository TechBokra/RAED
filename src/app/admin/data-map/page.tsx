import type { Metadata } from 'next';

import { StatCard } from '@/components/admin/StatCard';
import { DataMapExplorer } from '@/components/data-map/DataMapExplorer';
import { RescanButton } from '@/components/data-map/RescanButton';
import { LoadError } from '@/components/ui/PageStates';
import { getDataMapScan } from '@/data/admin-data-map';
import { requirePermission } from '@/lib/auth/session';
import { deriveCards, deriveFindings, formatBytes, formatCount } from '@/lib/data-map/scan';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'خريطة البيانات | إدارة رائد' };
export const dynamic = 'force-dynamic';

export default async function DataMapPage() {
  await requirePermission('canManageSettings');
  const scan = await getDataMapScan();
  if (!scan) return <LoadError what="خريطة البيانات" />;

  const findings = deriveFindings(scan);
  const cards = deriveCards(scan, findings);
  const biggest = scan.tables.slice(0, 8);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-1">
          <h1 className="text-2xl font-bold">خريطة البيانات</h1>
          <p className="text-sm text-raed-green/70">
            فاحص حي: كل ما تفتح الصفحة أو تضغط «افحص تاني»، يقرأ أرقام القاعدة الفعلية ويظلّل نقاط
            الانتباه على مسار البيانات. لا يقرأ بيانات شخصية: أعدادًا وأحجامًا وأعمار طلبات فقط.
          </p>
          <p className="text-xs text-raed-green/70">
            آخر فحص: {formatCairoDateTime(scan.scanned_at)}
          </p>
        </div>
        <RescanButton />
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.id} className={c.warn ? 'rounded-2xl ring-2 ring-amber-400' : undefined}>
            <StatCard label={c.label} value={c.value} note={c.sub} />
          </div>
        ))}
      </div>

      <DataMapExplorer scan={scan} findings={findings} />

      <section
        aria-label="أكبر الجداول"
        className="rounded-2xl border border-raed-green/10 bg-white p-5"
      >
        <h2 className="text-lg font-bold">أكبر الجداول حجمًا</h2>
        <p className="mt-1 text-sm text-raed-green/70">
          من {formatCount(scan.db.tables)} جدولًا، حجم القاعدة كلها{' '}
          {formatBytes(scan.db.size_bytes)}.
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[22rem] text-start text-sm">
            <thead className="text-raed-green/70">
              <tr>
                <th scope="col" className="py-2 text-start font-semibold">
                  الجدول
                </th>
                <th scope="col" className="py-2 text-start font-semibold">
                  الصفوف
                </th>
                <th scope="col" className="py-2 text-start font-semibold">
                  الحجم
                </th>
              </tr>
            </thead>
            <tbody>
              {biggest.map((t) => (
                <tr key={t.name} className="border-t border-raed-green/10">
                  <td className="py-2 font-mono text-xs" dir="ltr">
                    {t.name}
                  </td>
                  <td className="py-2 tabular-nums">{formatCount(t.rows)}</td>
                  <td className="py-2 tabular-nums">{formatBytes(t.bytes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
