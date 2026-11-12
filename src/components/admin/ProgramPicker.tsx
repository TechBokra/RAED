import Link from 'next/link';

import type { ProgramOption } from '@/data/admin/curriculum';

/** تبويبات اختيار البرنامج (الفئة العمرية) عبر ?program= في الصفحة الحالية. */
export function ProgramPicker({
  basePath,
  programs,
  current,
}: {
  basePath: string;
  programs: ProgramOption[];
  current: string;
}) {
  if (programs.length < 2) return null;
  return (
    <nav aria-label="البرنامج" className="flex flex-wrap gap-2">
      {programs.map((p) => (
        <Link
          key={p.slug}
          href={`${basePath}?program=${p.slug}`}
          aria-current={p.slug === current ? 'page' : undefined}
          className={`rounded-full px-4 py-2 text-sm font-semibold ${
            p.slug === current
              ? 'bg-raed-green text-white'
              : 'border border-raed-green/20 hover:bg-raed-sand/60'
          }`}
        >
          {p.ageBand.replace('-', '–')} سنة
        </Link>
      ))}
    </nav>
  );
}
