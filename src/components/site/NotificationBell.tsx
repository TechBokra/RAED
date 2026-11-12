import Link from 'next/link';

import { getUnreadCount } from '@/data/messages/notifications';

/** رابط الإشعارات مع عدّاد غير المقروء. مكوّن خادم: العدد من القاعدة لا من الذاكرة. */
export async function NotificationBell() {
  const unread = await getUnreadCount();
  return (
    <Link
      href="/notifications"
      className="relative font-semibold hover:underline"
      aria-label={unread > 0 ? `الإشعارات، ${unread} غير مقروء` : 'الإشعارات'}
    >
      الإشعارات
      {unread > 0 ? (
        <span
          aria-hidden="true"
          className="ms-1 inline-flex min-w-5 items-center justify-center rounded-full bg-raed-orange px-1.5 text-xs font-bold tabular-nums text-raed-green"
        >
          {unread > 99 ? '99+' : unread}
        </span>
      ) : null}
    </Link>
  );
}
