'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

export function IntroRequestForm({ action, childId }: { action: FormAction; childId: string }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const noteError = err?.field === 'note' ? err.error : null;

  if (state?.success) return <FormMessage state={state} />;

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="childId" value={childId} />
      <Field id="note" label="أفضل أوقات المتابعة أو أي ملاحظة" optional error={noteError}>
        <textarea
          {...fieldProps('note', noteError)}
          rows={2}
          maxLength={500}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'اطلب الجلسة التعريفية المجانية'}
      </button>
    </form>
  );
}
