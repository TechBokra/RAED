'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import { INCIDENT_STATUS_LABELS } from '@/lib/session-support/schemas';

type Props = {
  action: FormAction;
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
            className={compactInputClass}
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
            className={compactInputClass}
          />
        </div>
        <button type="submit" disabled={pending} className={smallPrimaryButton}>
          {pending ? 'لحظة…' : 'حفظ'}
        </button>
      </div>
      <InlineMessage state={state} />
    </form>
  );
}
