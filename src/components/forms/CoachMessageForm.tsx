'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  enrollmentId: string;
  childFirstName: string;
  /** رسالة هذا الأسبوع الحالية (للتعديل). */
  current: string | null;
};

/** رسالة المدرب الأسبوعية لطفل: قصيرة وإيجابية، يقرؤها الطفل ولا يردّ عليها. */
export function CoachMessageForm({ action, enrollmentId, childFirstName, current }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const bodyError = err?.field === 'body' ? err.error : null;
  const id = `coach-${enrollmentId}`;

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <Field
        id={id}
        label={`رسالة هذا الأسبوع إلى ${childFirstName}`}
        hint="جملتان أو ثلاث تشجّعه على شيء محدد فعله. لا أرقام هاتف ولا روابط."
        error={bodyError}
      >
        <textarea
          {...fieldProps(id, bodyError)}
          name="body"
          rows={3}
          maxLength={500}
          defaultValue={current ?? ''}
          required
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : current ? 'تحديث الرسالة' : 'إرسال الرسالة'}
      </button>
    </form>
  );
}
