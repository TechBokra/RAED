'use client';

import { useActionState } from 'react';
import type { AdminActionState } from '@/actions/admin-curriculum';

type Props = {
  action: (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;
  planId: string;
  currentPrice: number;
};

export function PlanPriceForm({ action, planId, currentPrice }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const inputId = `price-${planId}`;
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="planId" value={planId} />
      <div>
        <label htmlFor={inputId} className="mb-1 block text-xs font-semibold">
          السعر الإجمالي (جنيه)
        </label>
        <input
          id={inputId}
          name="price"
          type="text"
          inputMode="decimal"
          dir="ltr"
          defaultValue={String(currentPrice)}
          className="w-32 rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-start tabular-nums"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold text-raed-green hover:bg-raed-sand/50 disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'حفظ السعر'}
      </button>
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
    </form>
  );
}
