import type { Metadata } from 'next';
import Link from 'next/link';
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from '@/actions/notifications';
import { getNotifications } from '@/data/notifications';
import { homePathForRole } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { formatCairoDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'الإشعارات | رائد' };

export default async function NotificationsPage() {
  const profile = await requireUser('/notifications');
  const rows = await getNotifications();
  const unread = rows?.filter((n) => !n.read).length ?? 0;

  return (
    <div className="min-h-screen bg-raed-cream text-raed-green">
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-10">
        <p className="text-sm">
          <Link
            href={homePathForRole(profile.role)}
            className="font-semibold text-raed-orange hover:underline"
          >
            ← رجوع للوحتي
          </Link>
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">الإشعارات</h1>
          {unread > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button
                type="submit"
                className="rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold hover:bg-raed-sand/50"
              >
                تعليم الكل كمقروء
              </button>
            </form>
          ) : null}
        </div>

        {!rows ? (
          <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
            تعذّر تحميل الإشعارات الآن. حدّث الصفحة بعد قليل.
          </p>
        ) : rows.length === 0 ? (
          <p className="rounded-xl bg-white px-4 py-6 text-center text-raed-green/70">
            لا إشعارات حتى الآن.
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map((n) => (
              <li
                key={n.id}
                className={`space-y-2 rounded-2xl border p-4 ${
                  n.read
                    ? 'border-raed-green/10 bg-white'
                    : 'border-raed-orange/40 bg-raed-orange-light'
                }`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-bold">
                    {n.read ? null : <span className="sr-only">جديد: </span>}
                    {n.title}
                  </p>
                  <p className="text-xs text-raed-green/60">{formatCairoDateTime(n.createdAt)}</p>
                </div>
                <p className="text-sm">{n.message}</p>
                <div className="flex flex-wrap gap-3 text-sm">
                  {n.link ? (
                    <Link href={n.link} className="font-bold text-raed-orange hover:underline">
                      فتح
                    </Link>
                  ) : null}
                  {!n.read ? (
                    <form action={markNotificationReadAction}>
                      <input type="hidden" name="id" value={n.id} />
                      <button type="submit" className="font-semibold hover:underline">
                        تعليم كمقروء
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
