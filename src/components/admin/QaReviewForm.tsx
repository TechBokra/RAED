'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  sessionId: string;
};

export function QaReviewForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const notesId = `qa-notes-${sessionId}`;
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <fieldset className="flex flex-wrap items-center gap-3 text-sm">
        <legend className="mb-1 text-xs font-semibold">تقييم الجودة (1 ضعيف – 5 ممتاز)</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="flex items-center gap-1">
            <input type="radio" name="score" value={n} required />
            <span className="tabular-nums">{n}</span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor={notesId} className="mb-1 block text-xs font-semibold">
          ملاحظات (اختياري)
        </label>
        <textarea
          id={notesId}
          name="notes"
          rows={2}
          maxLength={4000}
          className={compactInputClass}
        />
      </div>
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'سجّل المراجعة'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
