import Link from 'next/link';

import { primaryButton } from '@/components/ui/styles';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-3xl font-bold">الصفحة غير موجودة</h1>
      <p className="text-raed-green/70">قد يكون الرابط قديمًا أو غير صحيح.</p>
      <Link href="/" className={primaryButton}>
        العودة للرئيسية
      </Link>
    </main>
  );
}
