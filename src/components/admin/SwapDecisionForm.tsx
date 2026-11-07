'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** قرار المشرف: يوافق مباشرة، أو يرفض بسبب يصل المدرب. الزران يرسلان القرار نفسه عبر قيمة الزر. */
export function SwapDecisionForm({ action, requestId }: { action: FormAction; requestId: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const id = `swap-note-${requestId}`;
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <div className="min-w-48 flex-1">
        <label htmlFor={id} className="mb-1 block text-xs font-semibold">
          ملاحظة (إلزامية عند الرفض)
        </label>
        <input id={id} name="note" maxLength={500} className={compactInputClass} />
      </div>
      <button
        type="submit"
        name="decision"
        value="approve"
        disabled={pending}
        className={smallPrimaryButton}
      >
        {pending ? 'لحظة…' : 'اعتمد'}
      </button>
      <button
        type="submit"
        name="decision"
        value="reject"
        disabled={pending}
        className={smallSecondaryButton}
      >
        ارفض
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
