'use client';

import { useActionState } from 'react';
import type { PaymentAdminState } from '@/actions/admin-payments';

type Props = {
  action: (prev: PaymentAdminState, formData: FormData) => Promise<PaymentAdminState>;
  enrollmentId: string;
};

export function PaymentDecisionForm({ action, enrollmentId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const noteId = `note-${enrollmentId}`;

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (
          submitter?.value === 'approve' &&
          !window.confirm('تأكيد الدفع وتفعيل الاشتراك؟ تأكد أن المبلغ وصل فعلًا.')
        ) {
          e.preventDefault();
        }
      }}
      className="space-y-2"
    >
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <div>
        <label htmlFor={noteId} className="mb-1 block text-xs font-semibold">
          سبب الرفض (يصل لولي الأمر)
        </label>
        <input
          id={noteId}
          name="note"
          type="text"
          maxLength={500}
          className="w-full rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
          className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
        >
          {pending ? 'لحظة…' : 'تأكيد الدفع'}
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={pending}
          className="rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold text-raed-green hover:bg-raed-sand/50 disabled:opacity-50"
        >
          رفض الإيصال
        </button>
      </div>
      {state && !state.success ? (
        <p role="alert" className="text-xs text-red-600">
          {state.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="text-xs text-raed-green-muted">
          {state.data.message}
        </p>
      ) : null}
    </form>
  );
}
