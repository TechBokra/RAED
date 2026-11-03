'use client';

import { useActionState } from 'react';
import type { AdminActionState } from '@/actions/admin-curriculum';

type Props = {
  action: (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;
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
      {state && !state.success ? (
        <span role="alert" className="text-xs text-red-600">
          {state.error}
        </span>
      ) : null}
      {state && state.success ? (
        <span role="status" className="text-xs text-raed-green-muted">
          {state.data.message}
        </span>
      ) : null}
      {state && state.success && state.data.credentials ? (
        <span className="mt-1 block rounded-lg border border-raed-orange/40 bg-white p-2 text-xs">
          <span className="block font-bold">احفظ البيانات الآن (لن تظهر مرة أخرى):</span>
          <span className="block" dir="ltr">
            {state.data.credentials.identifier}
          </span>
          <span className="block font-bold tabular-nums" dir="ltr">
            {state.data.credentials.password}
          </span>
        </span>
      ) : null}
    </form>
  );
}
