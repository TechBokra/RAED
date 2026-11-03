import type { SupportFormState } from '@/actions/session-support';

/** رسالة نتيجة النموذج: خطأ بدور alert ونجاح بدور status. */
export function FormStatus({ state }: { state: SupportFormState }) {
  if (!state) return null;
  return state.success ? (
    <p role="status" className="rounded-xl bg-raed-sand/60 px-4 py-3 text-sm">
      {state.data.message}
    </p>
  ) : (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {state.error}
    </p>
  );
}

export const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-sm outline-none focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

export const primaryButton =
  'rounded-xl bg-raed-orange px-5 py-2.5 text-sm font-bold text-white hover:bg-raed-orange-hover disabled:cursor-not-allowed disabled:opacity-50';
