import type { Metadata } from 'next';
import Link from 'next/link';

import { StatCard } from '@/components/admin/StatCard';
import { LoadError } from '@/components/ui/PageStates';
import { getAdminNavContext } from '@/data/admin/nav';
import { getAdminOverview } from '@/data/admin/overview';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'لوحة الإدارة | رائد' };

export default async function AdminHome() {
  const [o, { groups, badges }] = await Promise.all([getAdminOverview(), getAdminNavContext()]);
  if (!o) {
    return <LoadError what="الأرقام" />;
  }

  const nextStep =
    o.sessionsApproved < o.sessionsTotal
      ? {
          href: '/admin/curriculum',
          text: `راجع واعتمد جلسات المنهج (${o.sessionsApproved} من ${o.sessionsTotal} معتمدة)`,
        }
      : o.plansActive < o.plansTotal
        ? { href: '/admin/plans', text: 'فعّل خطط الاشتراك' }
        : null;

  const attention = groups
    .flatMap((g) => g.items)
    .flatMap((i) => {
      const b = i.badge ? badges[i.badge] : undefined;
      return b && b.count > 0 ? [{ href: i.href, label: i.label, ...b }] : [];
    })
    .sort((x, y) => Number(y.urgent) - Number(x.urgent));

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">نظرة عامة</h1>

      <section aria-label="يحتاج منك الآن">
        <h2 className="mb-3 text-lg font-bold">يحتاج منك الآن</h2>
        {attention.length === 0 ? (
          <p className="rounded-2xl border border-raed-green/10 bg-white p-5 text-sm">
            لا شيء ينتظر قرارك الآن.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {attention.map((a) => (
              <li key={a.href}>
                <Link
                  href={a.href}
                  className={`flex items-center justify-between gap-3 rounded-2xl border p-4 font-semibold hover:underline ${
                    a.urgent
                      ? 'border-red-300 bg-red-50'
                      : 'border-raed-orange/30 bg-raed-orange-light'
                  }`}
                >
                  <span>{a.label}</span>
                  <span className="text-xl font-bold tabular-nums">
                    <span className="sr-only">{a.urgent ? 'عاجل: ' : 'بانتظار: '}</span>
                    {a.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {nextStep ? (
        <div className="rounded-2xl border border-raed-orange/30 bg-raed-orange-light p-5">
          <p className="mb-1 text-sm font-bold">الخطوة التالية لفتح الاشتراك</p>
          <Link
            href={nextStep.href}
            className="font-semibold text-raed-orange-deep hover:underline"
          >
            {nextStep.text}
          </Link>
        </div>
      ) : null}

      <section aria-label="الأرقام" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="أولياء الأمور" value={o.guardians} />
        <StatCard label="الأبناء المسجلون" value={o.children} />
        <StatCard
          label="جلسات المنهج المعتمدة"
          value={o.sessionsApproved}
          note={`من ${o.sessionsTotal}`}
        />
        <StatCard label="الخطط المفعّلة" value={o.plansActive} note={`من ${o.plansTotal}`} />
      </section>

      <section aria-label="الاشتراكات حسب الحالة">
        <h2 className="mb-3 text-lg font-bold">الاشتراكات حسب الحالة</h2>
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {Object.entries(o.enrollmentsByStatus).map(([status, n]) => (
            <li key={status} className="flex justify-between rounded-xl bg-white px-4 py-2">
              <span>{ENROLLMENT_STATUS_LABELS[status] ?? status}</span>
              <span className="font-bold tabular-nums">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="أقسام الإدارة">
        <h2 className="mb-3 text-lg font-bold">أقسام الإدارة</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g.id} className="rounded-2xl border border-raed-green/10 bg-white p-5">
              <h3 className="mb-2 font-bold">{g.label}</h3>
              <ul className="space-y-2 text-sm">
                {g.items.map((i) => (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      className="font-semibold text-raed-orange-deep hover:underline"
                    >
                      {i.label}
                    </Link>
                    <span className="block text-raed-green/70">{i.hint}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
