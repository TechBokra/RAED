'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import type { AdminBadges } from '@/data/admin/nav';
import { activeNavHref, type AdminNavGroup } from '@/lib/admin/nav';

function Badge({ count, urgent }: { count: number; urgent: boolean }) {
  if (count <= 0) return null;
  return (
    <span
      className={`ms-auto min-w-[1.5rem] rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
        urgent ? 'bg-red-600 text-white' : 'bg-raed-orange text-raed-green'
      }`}
    >
      <span className="sr-only">{urgent ? 'عاجل: ' : 'بانتظار: '}</span>
      {count}
    </span>
  );
}

/** قائمة الإدارة: مجموعات تُطوى، تبقى مجموعة الصفحة الحالية مفتوحة، وعدّادات لما يحتاج متابعة. */
export function AdminNav({
  groups,
  badges,
}: {
  groups: readonly AdminNavGroup[];
  badges: AdminBadges;
}) {
  const pathname = usePathname();
  const activeHref = activeNavHref(pathname);
  const activeGroup = groups.find((g) => g.items.some((i) => i.href === activeHref))?.id;
  // الفتح اليدوي يُضاف فوق مجموعة الصفحة الحالية (التي لا تُطوى ما دمنا فيها).
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());

  const toggle = (id: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const linkClass = (href: string) =>
    `flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-raed-sand/60 ${
      href === activeHref ? 'bg-raed-sand font-bold' : 'font-medium'
    }`;

  return (
    <nav aria-label="أقسام الإدارة" className="flex flex-col gap-1">
      <Link
        href="/admin"
        aria-current={pathname === '/admin' ? 'page' : undefined}
        className={`flex items-center gap-2 rounded-lg px-3 py-2.5 font-bold hover:bg-raed-sand/60 ${
          pathname === '/admin' ? 'bg-raed-sand' : ''
        }`}
      >
        نظرة عامة
      </Link>

      {groups.map((g) => {
        const isOpen = g.id === activeGroup || opened.has(g.id);
        const pending = g.items.reduce(
          (n, i) => n + (i.badge ? (badges[i.badge]?.count ?? 0) : 0),
          0,
        );
        const urgent = g.items.some((i) => i.badge && badges[i.badge]?.urgent);
        const panelId = `admin-nav-${g.id}`;
        return (
          <div key={g.id} className="mt-1">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggle(g.id)}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-bold hover:bg-raed-sand/60"
            >
              <span aria-hidden="true" className="w-3 text-xs">
                {isOpen ? '▾' : '◂'}
              </span>
              <span>{g.label}</span>
              {!isOpen ? <Badge count={pending} urgent={urgent} /> : null}
            </button>
            {isOpen ? (
              <ul id={panelId} className="mb-1 ms-3 border-s border-raed-green/15 ps-2">
                {g.items.map((i) => {
                  const b = i.badge ? badges[i.badge] : undefined;
                  return (
                    <li key={i.href}>
                      <Link
                        href={i.href}
                        aria-current={i.href === activeHref ? 'page' : undefined}
                        className={linkClass(i.href)}
                      >
                        <span>{i.label}</span>
                        {b ? <Badge count={b.count} urgent={b.urgent} /> : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}
