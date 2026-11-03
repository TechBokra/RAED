'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  /** حقول مخفية تحدد الكيان (مثل enrollmentId). المفتاح الأول يُستعمل لتفرد معرّف حقل الملاحظة. */
  hidden: Record<string, string>;
  noteLabel: string;
  approveLabel: string;
  rejectLabel: string;
  /** إن وُجدت تظهر نافذة تأكيد قبل الموافقة. */
  confirmApprove?: string;
};

/** قرار إداري ثنائي (موافقة/رفض) مع ملاحظة؛ تُرسَل القيمة في الحقل `decision` (approve|reject). */
export function DecisionForm({
  action,
  hidden,
  noteLabel,
  approveLabel,
  rejectLabel,
  confirmApprove,
}: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const noteId = `note-${Object.values(hidden).join('-')}`;

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (confirmApprove && submitter?.value === 'approve' && !window.confirm(confirmApprove)) {
          e.preventDefault();
        }
      }}
      className="space-y-2"
    >
      {Object.entries(hidden).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <div>
        <label htmlFor={noteId} className="mb-1 block text-xs font-semibold">
          {noteLabel}
        </label>
        <input id={noteId} name="note" type="text" maxLength={1000} className={compactInputClass} />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          name="decision"
          value="approve"
          disabled={pending}
          className={smallPrimaryButton}
        >
          {pending ? 'لحظة…' : approveLabel}
        </button>
        <button
          type="submit"
          name="decision"
          value="reject"
          disabled={pending}
          className={smallSecondaryButton}
        >
          {rejectLabel}
        </button>
      </div>
      <InlineMessage state={state} />
    </form>
  );
}
