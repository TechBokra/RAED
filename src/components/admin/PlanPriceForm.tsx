'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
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
      <InlineMessage state={state} />
    </form>
  );
}
