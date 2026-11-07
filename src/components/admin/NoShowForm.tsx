'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** تسجيل عدم حضور المدرب لجلسة فات موعدها: ملاحظة قصيرة إلزامية، والتعويض تلقائي. */
export function NoShowForm({ action, sessionId }: { action: FormAction; sessionId: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const id = `noshow-${sessionId}`;
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!window.confirm('تسجيل عدم حضور المدرب؟ ستُؤجَّل الجلسة وما بعدها وتُشعَر الأسرة.')) {
          e.preventDefault();
        }
      }}
      className="flex flex-wrap items-end gap-2"
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <div className="min-w-48 flex-1">
        <label htmlFor={id} className="mb-1 block text-xs font-semibold">
          ملاحظة
        </label>
        <input
          id={id}
          name="note"
          required
          minLength={3}
          maxLength={500}
          className={compactInputClass}
        />
      </div>
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'سجّل عدم حضور المدرب'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
