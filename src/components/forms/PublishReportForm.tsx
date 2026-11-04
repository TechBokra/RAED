'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; reportId: string };

/** مراجعة المدرب: توصية اختيارية ثم نشر التقرير لولي الأمر. */
export function PublishReportForm({ action, reportId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const noteError = err?.field === 'note' ? err.error : null;
  const id = `note-${reportId}`;

  if (state?.success) return <FormMessage state={state} />;

  return (
    <form
      action={formAction}
      className="space-y-3 border-t border-raed-green/10 pt-4"
      onSubmit={(e) => {
        if (!window.confirm('سيرى ولي الأمر التقرير فور نشره. متابعة؟')) e.preventDefault();
      }}
    >
      <input type="hidden" name="reportId" value={reportId} />
      <Field id={id} label="توصيتك لولي الأمر" optional error={noteError}>
        <textarea
          {...fieldProps(id, noteError)}
          name="note"
          rows={3}
          maxLength={2000}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'نشر التقرير'}
      </button>
    </form>
  );
}
