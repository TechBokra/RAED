'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { type DashNavItem, isNavActive, SITE_LINKS } from '@/lib/dashboard-nav';

type Props = {
  label: string;
  /** جذر اللوحة (/account أو /student). */
  root: string;
  items: readonly DashNavItem[];
  /** عرض المحتوى الأقصى ليتحاذى مع الترويسة. */
  width: 'max-w-3xl' | 'max-w-5xl';
};

/**
 * شريط تنقل اللوحة: أقسام قصيرة تُمرَّر أفقيًا على الهاتف، وروابط الموقع في طرفه
 * ليصل المستخدم للباقات والورش ويطلب ويتابع من الموقع مباشرة.
 */
export function DashboardNav({ label, root, items, width }: Props) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="border-b border-raed-green/10 bg-white/80">
      <ul
        className={`mx-auto flex ${width} items-center gap-1 overflow-x-auto px-4 py-1.5 text-sm`}
      >
        {items.map((i) => {
          const active = isNavActive(pathname, i.href, root);
          return (
            <li key={i.href} className="shrink-0">
              <Link
                href={i.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 hover:bg-raed-sand/60 ${
                  active ? 'bg-raed-sand font-bold' : 'font-medium'
                }`}
              >
                {i.label}
                {i.badge ? (
                  <span className="min-w-[1.25rem] rounded-full bg-raed-orange px-1.5 text-center text-xs font-bold tabular-nums text-raed-green">
                    <span className="sr-only">بانتظارك: </span>
                    {i.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
        <li aria-hidden="true" className="ms-auto shrink-0 ps-2 text-raed-green/30">
          |
        </li>
        {SITE_LINKS.map((l) => (
          <li key={l.href} className="shrink-0">
            <Link
              href={l.href}
              className="inline-block rounded-lg px-2.5 py-2 text-xs font-semibold text-raed-orange-deep hover:underline"
            >
              {l.label} ↗
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
