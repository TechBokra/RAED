'use client';

import { useActionState } from 'react';

import { CredentialsBox } from '@/components/admin/CredentialsBox';
import { InlineMessage } from '@/components/ui/FormMessage';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
  hidden: Record<string, string>;
  label: string;
  tone?: 'primary' | 'neutral';
  confirmMessage?: string;
  disabledReason?: string;
};

const TONES = {
  primary: 'bg-raed-green text-white hover:bg-raed-green-light',
  neutral: 'border border-raed-green/30 text-raed-green hover:bg-raed-sand/50',
} as const;

/** زر إجراء إداري واحد: يرسل حقولًا مخفية، يعرض نتيجة العملية، ولا يكذب (معطّل مع سبب إن لزم). */
export function AdminActionForm({
  action,
  hidden,
  label,
  tone = 'primary',
  confirmMessage,
  disabledReason,
}: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const disabled = pending || Boolean(disabledReason);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirmMessage && !window.confirm(confirmMessage)) e.preventDefault();
      }}
      className="inline-flex flex-col items-start gap-1"
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button
        type="submit"
        disabled={disabled}
        title={disabledReason}
        className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${TONES[tone]}`}
      >
        {pending ? 'لحظة…' : label}
      </button>
      {disabledReason ? <span className="text-xs text-raed-green/70">{disabledReason}</span> : null}
      <InlineMessage state={state} />
      {state && state.success && state.data.credentials ? (
        <CredentialsBox credentials={state.data.credentials} compact />
      ) : null}
    </form>
  );
}
