'use client';

import { useActionState } from 'react';

import { PAYMENT_METHOD_LABELS, PAYMENT_METHODS } from '@/lib/enrollment/schemas';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  /** إيصال الاشتراك (القسط الأول أو الدفعة الكاملة). */
  enrollmentId?: string;
  /** إيصال قسط لاحق. يلزم أحد المعرّفين. */
  installmentId?: string;
  /** إيصال حجز ورشة. */
  workshopBookingId?: string;
};

export function ReceiptForm({ action, enrollmentId, installmentId, workshopBookingId }: Props) {
  const target = installmentId
    ? { name: 'installmentId', id: installmentId }
    : workshopBookingId
      ? { name: 'bookingId', id: workshopBookingId }
      : { name: 'enrollmentId', id: enrollmentId ?? '' };
  const fileId = `receipt-${target.id}`;
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const success = state && state.success ? state.data.message : null;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name={target.name} value={target.id} />

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">طريقة التحويل التي استخدمتها</legend>
        {PAYMENT_METHODS.map((m) => (
          <label key={m} className="flex items-center gap-2">
            <input type="radio" name="method" value={m} required />
            <span>{PAYMENT_METHOD_LABELS[m]}</span>
          </label>
        ))}
        {error?.field === 'method' ? <p className="text-sm text-red-600">{error.error}</p> : null}
      </fieldset>

      <div>
        <label htmlFor={fileId} className="mb-1.5 block text-sm font-semibold">
          صورة الإيصال
        </label>
        <input
          id={fileId}
          name="receipt"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          required
          className="block w-full text-sm"
        />
        <p className="mt-1.5 text-xs text-raed-green/70">
          صورة واضحة يظهر فيها المبلغ والرقم المرجعي. JPG أو PNG أو PDF، حتى 4 ميجا.
        </p>
        {error?.field === 'receipt' ? (
          <p className="mt-1 text-sm text-red-600">{error.error}</p>
        ) : null}
      </div>

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm">
          {success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-raed-green transition hover:bg-raed-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'جارٍ الرفع…' : 'إرسال الإيصال'}
      </button>
    </form>
  );
}
