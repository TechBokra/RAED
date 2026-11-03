'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  initial: { instapay: string; vodafoneCash: string };
};

export function PaymentSettingsForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="max-w-md space-y-5" noValidate>
      <Field id="instapay" label="عنوان إنستاباي" error={err('instapay')}>
        <input
          {...fieldProps('instapay', err('instapay'))}
          dir="ltr"
          defaultValue={initial.instapay}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="vodafoneCash" label="رقم فودافون كاش" error={err('vodafoneCash')}>
        <input
          {...fieldProps('vodafoneCash', err('vodafoneCash'))}
          dir="ltr"
          inputMode="numeric"
          defaultValue={initial.vodafoneCash}
          className={`${inputClass} text-start`}
        />
      </Field>
      <FormMessage state={state} />
      <button
        type="submit"
        disabled={pending}
        className={`${smallPrimaryButton} px-5 py-2.5 text-base`}
      >
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
    </form>
  );
}
