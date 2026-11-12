import { UserPlus, Users } from 'lucide-react';
import Link from 'next/link';

import type { ChildItem } from './types';

export interface ChildrenListProps {
  childrenList: ChildItem[];
  addChildHref: string;
}

export function ChildrenList({ childrenList, addChildHref }: ChildrenListProps) {
  if (!childrenList || childrenList.length === 0) {
    return (
      <section
        aria-labelledby="children-list-heading"
        className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
      >
        <div className="flex flex-col items-center justify-center text-center py-6">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-raed-sand/50 text-raed-green/70">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 id="children-list-heading" className="text-lg font-bold text-raed-green">
            الأبناء المسجلون
          </h2>
          <p className="mt-2 text-sm text-raed-green/70">لم تضف أي ابن بعد</p>
          <div className="mt-6">
            <Link
              href={addChildHref}
              className="inline-flex items-center gap-2 rounded-xl bg-raed-orange px-5 py-2.5 text-sm font-semibold text-raed-green shadow-sm transition hover:bg-raed-orange/90 focus:outline-none focus:ring-2 focus:ring-raed-orange focus:ring-offset-2"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>إضافة ابن</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="children-list-heading"
      className="rounded-2xl border border-raed-green/10 bg-white p-6 shadow-sm md:p-8"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-raed-green/10 pb-4">
        <div>
          <h2 id="children-list-heading" className="text-lg font-bold text-raed-green">
            الأبناء المسجلون
          </h2>
          <p className="mt-1 text-xs text-raed-green/70">ملفات الأبناء المتابعين في المنصة</p>
        </div>
        <Link
          href={addChildHref}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-orange px-4 py-2 text-sm font-semibold text-raed-green shadow-sm transition hover:bg-raed-orange/90 focus:outline-none focus:ring-2 focus:ring-raed-orange focus:ring-offset-2"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة ابن</span>
        </Link>
      </div>

      <ul className="mt-4 divide-y divide-raed-green/5" role="list">
        {childrenList.map((child) => (
          <li
            key={child.id}
            className="flex items-center justify-between py-3.5 first:pt-2 last:pb-1"
          >
            <div className="flex items-center gap-3">
              <span className="font-medium text-raed-green">{child.fullName}</span>
              <span className="text-raed-green/70" aria-hidden="true">
                ·
              </span>
              <span className="text-sm text-raed-green/70">{child.ageGroup}</span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
