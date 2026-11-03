'use client';

import Link from 'next/link';

import { primaryButton, secondaryButton } from '@/components/ui/styles';

/** حد أخطاء عام: لا نعرض رسالة الخطأ التقنية للمستخدم (قد تحوي تفاصيل داخلية). */
export default function GlobalSegmentError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main
      role="alert"
      className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center"
    >
      <h1 className="text-3xl font-bold">حدث خطأ غير متوقع</h1>
      <p className="text-raed-green/70">
        لم تضع بياناتك. جرّب مرة أخرى، وإن تكرر الأمر فتواصل مع الدعم.
      </p>
      <div className="flex gap-3">
        <button type="button" onClick={reset} className={primaryButton}>
          حاول مرة أخرى
        </button>
        <Link href="/" className={secondaryButton}>
          الرئيسية
        </Link>
      </div>
    </main>
  );
}
