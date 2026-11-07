'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { smallSecondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

export function CancelRequestForm({
  action,
  requestId,
}: {
  action: FormAction;
  requestId: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <button type="submit" disabled={pending} className={smallSecondaryButton}>
        {pending ? 'لحظة…' : 'إلغاء الطلب'}
      </button>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}
