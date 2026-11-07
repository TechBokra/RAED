'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallSecondaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  hidden: Record<string, string>;
  label: string;
  placeholder: string;
  confirmMessage?: string;
};

/** إجراء إداري يتطلب سببًا مكتوبًا (إلغاء موعد/حجز): حقل سبب وزر، ونتيجة العملية. */
export function ReasonActionForm({ action, hidden, label, placeholder, confirmMessage }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const reasonId = `reason-${Object.values(hidden).join('-')}`;

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault();
      }}
      className="space-y-1.5"
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={reasonId} className="sr-only">
          {placeholder}
        </label>
        <input
          id={reasonId}
          name="reason"
          type="text"
          required
          minLength={3}
          maxLength={300}
          placeholder={placeholder}
          className={`${compactInputClass} min-w-0 flex-1`}
        />
        <button type="submit" disabled={pending} className={smallSecondaryButton}>
          {pending ? 'لحظة…' : label}
        </button>
      </div>
      <InlineMessage state={state} size="sm" />
    </form>
  );
}
