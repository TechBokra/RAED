import type { ReactNode } from 'react';

/** فشل تحميل بيانات صفحة: رسالة صادقة بدل حالة فارغة كاذبة. */
export function LoadError({ what }: { what: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-red-700">
      تعذّر تحميل {what} الآن. حدّث الصفحة بعد قليل.
    </p>
  );
}

/** لا بيانات بعد (حالة فراغ صادقة). */
export function EmptyState({
  children,
  align = 'center',
}: {
  children: ReactNode;
  align?: 'center' | 'start';
}) {
  return (
    <p
      className={`rounded-xl bg-white px-4 text-raed-green/70 ${
        align === 'center' ? 'py-6 text-center' : 'py-5'
      }`}
    >
      {children}
    </p>
  );
}
