import type { Metadata } from 'next';
import Link from 'next/link';

import { EmptyState, LoadError } from '@/components/ui/PageStates';
import { getGuardianSessions, type GuardianSessionRow } from '@/data/guardian/sessions';
import { formatCairoDateTime } from '@/lib/format';
import { SESSION_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'جلساتي | رائد' };

function SessionList({ title, rows }: { title: string; rows: GuardianSessionRow[] }) {
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <EmptyState align="start">لا جلسات هنا الآن.</EmptyState>
      ) : (
        <ul className="space-y-3">
          {rows.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4"
            >
              <div>
                <p className="font-semibold">
                  {s.childName} · الجلسة <span className="tabular-nums">{s.position}</span> ·{' '}
                  {s.title}
                  {s.adapted ? (
                    <span className="ms-2 rounded-full bg-raed-sand px-2 py-0.5 text-xs font-bold">
                      كُيِّفت لطفلك
                    </span>
                  ) : null}
                </p>
                <p className="text-sm text-raed-green/70">
                  {s.scheduledAt ? formatCairoDateTime(s.scheduledAt) : ''} ·{' '}
                  {SESSION_STATUS_LABELS[s.status] ?? s.status}
                </p>
              </div>
              <Link
                href={`/account/sessions/${s.id}`}
                className="rounded-lg border border-raed-green/30 px-4 py-2 text-sm font-semibold hover:bg-raed-sand/50"
              >
                التفاصيل
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function GuardianSessionsPage() {
  const rows = await getGuardianSessions();
  if (!rows) {
    return <LoadError what="الجلسات" />;
  }

  const open = new Set(['pending', 'scheduled', 'confirmed']);
  const upcoming = rows.filter((s) => open.has(s.status));
  const past = rows.filter((s) => !open.has(s.status)).reverse();

  return (
    <div className="space-y-8">
      <p className="text-sm">
        <Link href="/account" className="font-semibold text-raed-orange-deep hover:underline">
          ← لوحتي
        </Link>
      </p>
      <h1 className="text-2xl font-bold">جلسات أبنائي</h1>
      <SessionList title="القادمة" rows={upcoming} />
      <SessionList title="السابقة" rows={past} />
    </div>
  );
}
