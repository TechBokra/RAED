'use client';

import { useActionState } from 'react';
import type { PaymentAdminState } from '@/actions/admin-payments';

type Props = {
  action: (prev: PaymentAdminState, formData: FormData) => Promise<PaymentAdminState>;
  initial: { instapay: string; vodafoneCash: string };
};

const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-start outline-none focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

export function PaymentSettingsForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;

  return (
    <form action={formAction} className="max-w-md space-y-5" noValidate>
      <div>
        <label htmlFor="instapay" className="mb-1.5 block text-sm font-semibold">
          عنوان إنستاباي
        </label>
        <input
          id="instapay"
          name="instapay"
          dir="ltr"
          defaultValue={initial.instapay}
          className={inputClass}
        />
        {error?.field === 'instapay' ? (
          <p className="mt-1 text-sm text-red-600">{error.error}</p>
        ) : null}
      </div>
      <div>
        <label htmlFor="vodafoneCash" className="mb-1.5 block text-sm font-semibold">
          رقم فودافون كاش
        </label>
        <input
          id="vodafoneCash"
          name="vodafoneCash"
          dir="ltr"
          inputMode="numeric"
          defaultValue={initial.vodafoneCash}
          className={inputClass}
        />
        {error?.field === 'vodafoneCash' ? (
          <p className="mt-1 text-sm text-red-600">{error.error}</p>
        ) : null}
      </div>
      {error && !error.field ? (
        <p role="alert" className="text-sm text-red-600">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="text-sm text-raed-green-muted">
          {state.data.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-xl bg-raed-green px-5 py-2.5 font-bold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
    </form>
  );
}
