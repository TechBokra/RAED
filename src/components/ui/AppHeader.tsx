import Link from 'next/link';

import { signOutAction } from '@/actions/auth';
import { NotificationBell } from '@/components/site/NotificationBell';

type Props = {
  /** اسم الشريط (يظهر يمينًا): «رائد»، «رائد · الإدارة»… */
  brand: string;
  /** وجهة الشعار. بلا قيمة = نص ثابت (لحساب الطفل). */
  brandHref?: string;
  /** اسم المستخدم (وصفته إن لزم). يُقصّ على الشاشات الضيقة بدل أن يدفع العناصر خارج الشاشة. */
  userLabel?: string;
  signOutLabel?: string;
  /** عرض المحتوى الأقصى (أصناف ثابتة ليتعرّف عليها Tailwind). */
  width: 'max-w-3xl' | 'max-w-4xl' | 'max-w-5xl' | 'max-w-6xl';
};

/** ترويسة لوحات الحساب/المدرب/الطالب/الإدارة: صف واحد على الشاشات الواسعة، وتلتف على الهاتف دون تجاوز العرض. */
export function AppHeader({
  brand,
  brandHref,
  userLabel,
  signOutLabel = 'تسجيل الخروج',
  width,
}: Props) {
  return (
    <header className="border-b border-raed-green/10 bg-white">
      <div
        className={`mx-auto flex ${width} flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2`}
      >
        {brandHref ? (
          <Link href={brandHref} className="py-1 text-xl font-bold">
            {brand}
          </Link>
        ) : (
          <span className="py-1 text-xl font-bold">{brand}</span>
        )}
        <div className="flex min-w-0 items-center gap-x-4 text-sm">
          {userLabel ? (
            <span className="max-w-[9rem] truncate sm:max-w-xs" title={userLabel}>
              {userLabel}
            </span>
          ) : null}
          <span className="inline-flex py-2">
            <NotificationBell />
          </span>
          <form action={signOutAction}>
            <button
              type="submit"
              className="py-2 font-semibold text-raed-orange-deep hover:underline"
            >
              {signOutLabel}
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
