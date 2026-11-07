'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { smallSecondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** سحب اقتراح تكييف ما زال معلّقًا. */
export function CancelSwapForm({ action, requestId }: { action: FormAction; requestId: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="inline-flex items-center gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <button type="submit" disabled={pending} className={smallSecondaryButton}>
        {pending ? 'لحظة…' : 'اسحب الاقتراح'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
