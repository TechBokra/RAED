'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** ولي الأمر: ملاحظة اختيارية ثم موافقة أو اعتذار. الموافقة لا تدفع ولا تشترك. */
export function DecideRequestForm({
  action,
  requestId,
}: {
  action: FormAction;
  requestId: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="requestId" value={requestId} />
      <label htmlFor={`note-${requestId}`} className="sr-only">
        ملاحظة لابنك (اختياري)
      </label>
      <input
        id={`note-${requestId}`}
        name="note"
        type="text"
        maxLength={300}
        placeholder="ملاحظة لابنك (اختياري)"
        className={compactInputClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          name="approve"
          value="yes"
          disabled={pending}
          className={smallPrimaryButton}
        >
          {pending ? 'لحظة…' : 'أوافق'}
        </button>
        <button
          type="submit"
          name="approve"
          value="no"
          disabled={pending}
          className={smallSecondaryButton}
        >
          اعتذر
        </button>
      </div>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}
