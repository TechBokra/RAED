'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** إقرار وتوقيع الميثاق: خانة صريحة ثم زر. التاريخ والنسخة تسجّلهما القاعدة لا النموذج. */
export function CharterSignForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-3">
      <label className="flex items-start gap-2 text-sm font-semibold">
        <input type="checkbox" name="agree" className="mt-1 h-4 w-4" required />
        <span>
          قرأت الميثاق كاملًا وأقرّ بالتزامي به، وأعلم أن مخالفته قد تُنهي تعاوني مع رائد.
        </span>
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'أوقّع الميثاق'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
