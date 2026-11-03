'use client';

import { useActionState } from 'react';
import type { SupportAdminState } from '@/actions/admin-support';
import { INCIDENT_STATUS_LABELS } from '@/lib/support/schemas';

type Props = {
  action: (prev: SupportAdminState, formData: FormData) => Promise<SupportAdminState>;
  incidentId: string;
  currentStatus: keyof typeof INCIDENT_STATUS_LABELS;
  currentNote: string | null;
};

export function IncidentStatusForm({ action, incidentId, currentStatus, currentNote }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const statusId = `inc-status-${incidentId}`;
  const noteId = `inc-note-${incidentId}`;

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="incidentId" value={incidentId} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor={statusId} className="mb-1 block text-xs font-semibold">
            الحالة
          </label>
          <select
            id={statusId}
            name="status"
            defaultValue={currentStatus}
            className="rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm"
          >
            {Object.entries(INCIDENT_STATUS_LABELS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-[14rem] flex-1">
          <label htmlFor={noteId} className="mb-1 block text-xs font-semibold">
            ملاحظة المتابعة / الحل (إلزامية عند الإغلاق)
          </label>
          <input
            id={noteId}
            name="note"
            type="text"
            maxLength={2000}
            defaultValue={currentNote ?? ''}
            className="w-full rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
        >
          {pending ? 'لحظة…' : 'حفظ'}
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
