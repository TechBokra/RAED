import Link from 'next/link';

/** أدوات مشتركة بين تبويبات الورش: رابط الصفحة مع المعاملات وشريط الترقيم. */
export const PAGE_SIZE = 15;

export function href(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const qs = sp.toString();
  return qs ? `/admin/offerings?${qs}` : '/admin/offerings';
}

export function Pager({
  page,
  pages,
  build,
}: {
  page: number;
  pages: number;
  build: (p: number) => string;
}) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="التنقل بين الصفحات" className="flex items-center justify-center gap-3 text-sm">
      {page > 1 ? (
        <Link href={build(page - 1)} className="font-semibold underline">
          السابق
        </Link>
      ) : null}
      <span className="text-raed-green/70">
        صفحة {page} من {pages}
      </span>
      {page < pages ? (
        <Link href={build(page + 1)} className="font-semibold underline">
          التالي
        </Link>
      ) : null}
    </nav>
  );
}
