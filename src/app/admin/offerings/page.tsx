import type { Metadata } from 'next';
import Link from 'next/link';

import { LoadError } from '@/components/ui/PageStates';
import {
  type AdminWorkshopBooking,
  getOfferingsAdminData,
  getWorkshopBookingsAdmin,
  getWorkshopHostOptions,
  getWorkshopSessionsAdmin,
} from '@/data/admin/offerings';
import { hasPermission, requirePermission } from '@/lib/auth/session';

import { BookingsTab } from './BookingsTab';
import { CatalogTab } from './CatalogTab';
import { InterestsTab } from './InterestsTab';
import { SessionsTab } from './SessionsTab';
import { href } from './shared';

export const metadata: Metadata = { title: 'الورش والاستشارات | إدارة رائد' };

const TABS = ['sessions', 'bookings', 'interests', 'catalog'] as const;
type Tab = (typeof TABS)[number];

type Props = {
  searchParams: Promise<{
    tab?: string;
    kind?: string;
    status?: string;
    q?: string;
    p?: string;
    b?: string;
  }>;
};

export default async function AdminOfferingsPage({ searchParams }: Props) {
  await requirePermission('canManageContent');
  const sp = await searchParams;
  const [canPay, canUsers] = await Promise.all([
    hasPermission('canConfirmPayments'),
    hasPermission('canManageUsers'),
  ]);

  const [data, sessions, bookings, hostOptions] = await Promise.all([
    getOfferingsAdminData(),
    getWorkshopSessionsAdmin(),
    canPay ? getWorkshopBookingsAdmin() : Promise.resolve([] as AdminWorkshopBooking[]),
    getWorkshopHostOptions(),
  ]);
  if (!data || !sessions || !bookings) return <LoadError what="الورش" />;

  const tab: Tab =
    TABS.includes(sp.tab as Tab) && (sp.tab !== 'bookings' || canPay)
      ? (sp.tab as Tab)
      : 'sessions';
  const published = data.offerings.filter((o) => o.status === 'published').length;
  const awaiting = bookings.filter((b) => b.status === 'awaiting_verification').length;
  const upcomingCount = sessions.filter(
    (s) => s.status === 'scheduled' && new Date(s.startsAt) > new Date(),
  ).length;
  const titleById = new Map(data.offerings.map((o) => [o.id, o.title]));
  const hosts = hostOptions ?? [];

  const tabs: { id: Tab; label: string; count?: number; alert?: boolean }[] = [
    { id: 'sessions', label: 'المواعيد', count: upcomingCount },
    ...(canPay
      ? [{ id: 'bookings' as const, label: 'الحجوزات', count: awaiting, alert: awaiting > 0 }]
      : []),
    { id: 'interests', label: 'الاهتمامات', count: data.interests.length },
    { id: 'catalog', label: 'الكتالوج', count: data.offerings.length },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">الورش والخدمات الاستشارية</h1>
        <p className="mt-1 text-sm text-raed-green/70">
          {published} من {data.offerings.length} منشورة للجمهور. لا يظهر موعد للجمهور إلا لورشة
          منشورة.
        </p>
      </div>

      <nav aria-label="أقسام الصفحة" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={href({ tab: t.id })}
            aria-current={t.id === tab ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
              t.id === tab
                ? 'bg-raed-green text-white'
                : 'border border-raed-green/30 text-raed-green hover:bg-raed-sand/50'
            }`}
          >
            {t.label}
            {t.count ? (
              <span
                className={`ms-1.5 rounded-full px-1.5 text-xs ${
                  t.alert ? 'bg-raed-orange text-raed-green' : 'bg-raed-sand text-raed-green'
                }`}
              >
                {t.count}
              </span>
            ) : null}
          </Link>
        ))}
      </nav>

      {tab === 'sessions' ? (
        <SessionsTab
          sessions={sessions}
          workshops={data.offerings
            .filter((o) => o.kind === 'workshop')
            .map((o) => ({
              id: o.id,
              title: o.status === 'published' ? o.title : `${o.title} (مسودة)`,
            }))}
          titleById={titleById}
          hosts={hosts}
        />
      ) : null}
      {tab === 'bookings' && canPay ? (
        <BookingsTab bookings={bookings} status={sp.status} page={Number(sp.b) || 1} />
      ) : null}
      {tab === 'interests' ? <InterestsTab data={data} canUsers={canUsers} /> : null}
      {tab === 'catalog' ? (
        <CatalogTab
          offerings={data.offerings}
          filter={{
            kind: sp.kind === 'workshop' || sp.kind === 'consultation' ? sp.kind : undefined,
            status: sp.status === 'draft' || sp.status === 'published' ? sp.status : undefined,
            q: sp.q,
          }}
          page={Number(sp.p) || 1}
        />
      ) : null}
    </div>
  );
}
