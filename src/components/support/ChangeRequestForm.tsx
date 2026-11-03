'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; sessionId: string };

export function ChangeRequestForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Field
        id="proposedLocal"
        label="الموعد المقترح (بتوقيت القاهرة)"
        error={err('proposedLocal')}
      >
        <input
          {...fieldProps('proposedLocal', err('proposedLocal'))}
          type="datetime-local"
          required
          className={inputClass}
        />
      </Field>
      <Field id="reason" label="سبب التغيير" error={err('reason')}>
        <textarea
          {...fieldProps('reason', err('reason'))}
          rows={3}
          maxLength={1000}
          required
          className={inputClass}
        />
      </Field>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل طلب التغيير'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
