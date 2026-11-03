'use client';

import { useActionState } from 'react';
import type { DiscountState } from '@/actions/admin-discounts';

type Props = { action: (prev: DiscountState, formData: FormData) => Promise<DiscountState> };

const input =
  'w-full rounded-lg border border-raed-green/20 bg-white px-3 py-2 text-sm outline-none focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

export function CreateDiscountForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (n: string) => (state && !state.success && state.field === n ? state.error : null);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <div>
        <label htmlFor="dc-code" className="mb-1 block text-sm font-semibold">
          الكود (إنجليزي)
        </label>
        <input
          id="dc-code"
          name="code"
          dir="ltr"
          required
          className={`${input} text-start uppercase`}
        />
        {err('code') ? <p className="mt-1 text-xs text-red-600">{err('code')}</p> : null}
      </div>
      <div>
        <label htmlFor="dc-kind" className="mb-1 block text-sm font-semibold">
          نوع الخصم
        </label>
        <select id="dc-kind" name="kind" defaultValue="percent" className={input}>
          <option value="percent">نسبة مئوية %</option>
          <option value="fixed">مبلغ ثابت (جنيه)</option>
        </select>
      </div>
      <div>
        <label htmlFor="dc-value" className="mb-1 block text-sm font-semibold">
          القيمة
        </label>
        <input
          id="dc-value"
          name="value"
          type="number"
          step="0.01"
          min="0.01"
          required
          dir="ltr"
          className={`${input} text-start`}
        />
        {err('value') ? <p className="mt-1 text-xs text-red-600">{err('value')}</p> : null}
      </div>
      <div>
        <label htmlFor="dc-max" className="mb-1 block text-sm font-semibold">
          أقصى عدد استخدامات (اختياري)
        </label>
        <input
          id="dc-max"
          name="maxUses"
          type="number"
          min="1"
          step="1"
          dir="ltr"
          className={`${input} text-start`}
        />
        {err('maxUses') ? <p className="mt-1 text-xs text-red-600">{err('maxUses')}</p> : null}
      </div>
      <div>
        <label htmlFor="dc-until" className="mb-1 block text-sm font-semibold">
          ينتهي في نهاية يوم (اختياري)
        </label>
        <input
          id="dc-until"
          name="validUntil"
          type="date"
          dir="ltr"
          className={`${input} text-start`}
        />
        {err('validUntil') ? (
          <p className="mt-1 text-xs text-red-600">{err('validUntil')}</p>
        ) : null}
      </div>
      <div>
        <label htmlFor="dc-note" className="mb-1 block text-sm font-semibold">
          ملاحظة داخلية (اختياري)
        </label>
        <input id="dc-note" name="note" maxLength={300} className={input} />
      </div>
      <div className="sm:col-span-2 space-y-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-xl bg-raed-orange px-5 py-2.5 text-sm font-bold text-white hover:bg-raed-orange-hover disabled:opacity-50"
        >
          {pending ? 'لحظة…' : 'أنشئ الكود'}
        </button>
        {state && !state.success && !state.field ? (
          <p role="alert" className="text-sm text-red-600">
            {state.error}
          </p>
        ) : null}
        {state && state.success ? (
          <p role="status" className="text-sm text-raed-green-muted">
            {state.data.message}
          </p>
        ) : null}
      </div>
    </form>
  );
}
