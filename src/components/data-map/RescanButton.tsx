'use client';

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { secondaryButton } from '@/components/ui/styles';

/** يعيد قراءة الصفحة من الخادم، فيُجرى فحص جديد للقاعدة. */
export function RescanButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => router.refresh())}
      className={`${secondaryButton} inline-flex items-center gap-2`}
    >
      <RefreshCw aria-hidden className={`size-4 ${pending ? 'animate-spin' : ''}`} />
      {pending ? 'جارٍ الفحص…' : 'افحص تاني'}
    </button>
  );
}
