'use client';

import { useActionState } from 'react';
import type { SupportAdminState } from '@/actions/admin-support';

type Props = {
  action: (prev: SupportAdminState, formData: FormData) => Promise<SupportAdminState>;
  requestId: string;
};

export function ChangeDecisionForm({ action, requestId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const noteId = `change-note-${requestId}`;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="requestId" value={requestId} />
      <div>
        <label htmlFor={noteId} className="mb-1 block text-xs font-semibold">
          ملاحظة (إلزامية عند الرفض، وتصل لصاحب الطلب)
        </label>
        <input
          id={noteId}
          name="note"
          type="text"
          maxLength={1000}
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
          {pending ? 'لحظة…' : 'موافقة وتحديث الموعد'}
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={pending}
          className="rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold text-raed-green hover:bg-raed-sand/50 disabled:opacity-50"
        >
          رفض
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
