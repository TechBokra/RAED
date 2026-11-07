'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

/** إلغاء المدرب جلسته بسبب مكتوب. التأكيد صريح لأن الإلغاء يؤجّل جلسات الطفل ويُشعر أسرته. */
export function CancelSessionForm({
  action,
  sessionId,
  lateWarning,
}: {
  action: FormAction;
  sessionId: string;
  /** أقل من 24 ساعة على الموعد: يُسجَّل غيابًا غير مبرَّر. */
  lateWarning: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const reasonId = `cancel-reason-${sessionId}`;
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        const msg = lateWarning
          ? 'الموعد بعد أقل من 24 ساعة: سيُسجَّل غيابًا غير مبرَّر عليك. هل تلغي الجلسة؟'
          : 'سيُؤجَّل هذا الموعد وما بعده أسبوعًا وتُشعَر الأسرة. هل تلغي الجلسة؟';
        if (!window.confirm(msg)) e.preventDefault();
      }}
      className="space-y-2"
    >
      <input type="hidden" name="sessionId" value={sessionId} />
      <label htmlFor={reasonId} className="block text-sm font-semibold">
        سبب الإلغاء
      </label>
      <textarea
        id={reasonId}
        name="reason"
        rows={2}
        required
        minLength={3}
        maxLength={500}
        className={compactInputClass}
      />
      {lateWarning ? (
        <p className="text-xs font-semibold text-red-700">
          تبقّى أقل من 24 ساعة: يُقبل الإلغاء لكنه يُسجَّل غيابًا غير مبرَّر.
        </p>
      ) : null}
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'ألغِ الجلسة وأخطر الأسرة'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
