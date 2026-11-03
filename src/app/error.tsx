'use client';

import Link from 'next/link';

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
        <button
          type="button"
          onClick={reset}
          className="rounded-xl bg-raed-orange px-5 py-2.5 font-bold text-white hover:bg-raed-orange-hover"
        >
          حاول مرة أخرى
        </button>
        <Link
          href="/"
          className="rounded-xl border border-raed-green/30 px-5 py-2.5 font-semibold hover:bg-raed-sand/50"
        >
          الرئيسية
        </Link>
      </div>
    </main>
  );
}
