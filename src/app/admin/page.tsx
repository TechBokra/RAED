import type { Metadata } from 'next';
import Link from 'next/link';

import { StatCard } from '@/components/admin/StatCard';
import { LoadError } from '@/components/ui/PageStates';
import { getAdminOverview } from '@/data/admin-overview';
import { getSupportCounts } from '@/data/admin-support';
import { ENROLLMENT_STATUS_LABELS } from '@/lib/labels';

export const metadata: Metadata = { title: 'لوحة الإدارة | رائد' };

export default async function AdminHome() {
  const [o, support] = await Promise.all([getAdminOverview(), getSupportCounts()]);
  if (!o) {
    return <LoadError what="الأرقام" />;
  }

  const pending = o.enrollmentsByStatus['awaiting_verification'] ?? 0;
  const nextStep =
    o.sessionsApproved < o.sessionsTotal
      ? {
          href: '/admin/curriculum',
          text: `راجع واعتمد جلسات المنهج (${o.sessionsApproved} من ${o.sessionsTotal} معتمدة)`,
        }
      : o.plansActive < o.plansTotal
        ? { href: '/admin/plans', text: 'فعّل خطط الاشتراك' }
        : null;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">نظرة عامة</h1>

      {support && (support.urgentIncidents > 0 || support.openIncidents > 0) ? (
        <div
          role="alert"
          className={`rounded-2xl border p-5 ${
            support.urgentIncidents > 0
              ? 'border-red-300 bg-red-50'
              : 'border-raed-orange/30 bg-raed-orange-light'
          }`}
        >
          <Link href="/admin/incidents" className="font-bold hover:underline">
            {support.urgentIncidents > 0
              ? `${support.urgentIncidents} بلاغ عاجل مفتوح يحتاج متابعة الآن`
              : `${support.openIncidents} بلاغ مفتوح`}
          </Link>
        </div>
      ) : null}

      {nextStep ? (
        <div className="rounded-2xl border border-raed-orange/30 bg-raed-orange-light p-5">
          <p className="mb-1 text-sm font-bold">الخطوة التالية لفتح الاشتراك</p>
          <Link href={nextStep.href} className="font-semibold text-raed-orange hover:underline">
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
        <StatCard label="بانتظار تأكيد الدفع" value={pending} />
        {support ? (
          <>
            <StatCard label="طلبات تغيير مواعيد معلّقة" value={support.pendingChanges} />
            <StatCard label="بلاغات مفتوحة" value={support.openIncidents} />
          </>
        ) : null}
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
    </div>
  );
}
