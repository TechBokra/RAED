'use client';

import { useActionState } from 'react';
import type { QaState } from '@/actions/admin-quality';

type Props = {
  action: (prev: QaState, formData: FormData) => Promise<QaState>;
  sessionId: string;
};

export function QaReviewForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const notesId = `qa-notes-${sessionId}`;
  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="sessionId" value={sessionId} />
      <fieldset className="flex flex-wrap items-center gap-3 text-sm">
        <legend className="mb-1 text-xs font-semibold">تقييم الجودة (1 ضعيف – 5 ممتاز)</legend>
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="flex items-center gap-1">
            <input type="radio" name="score" value={n} required />
            <span className="tabular-nums">{n}</span>
          </label>
        ))}
      </fieldset>
      <div>
        <label htmlFor={notesId} className="mb-1 block text-xs font-semibold">
          ملاحظات (اختياري)
        </label>
        <textarea
          id={notesId}
          name="notes"
          rows={2}
          maxLength={4000}
          className="w-full rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'سجّل المراجعة'}
      </button>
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
