import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-bold">الصفحة غير موجودة</h1>
      <p className="text-raed-green/70">قد يكون الرابط قديمًا أو غير صحيح.</p>
      <Link
        href="/"
        className="rounded-xl bg-raed-orange px-5 py-2.5 font-bold text-white hover:bg-raed-orange-hover"
      >
        العودة للرئيسية
      </Link>
    </main>
  );
}
