'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButtonBlock } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  mode: 'request' | 'update';
  action: FormAction;
};

/** نموذج طلب رابط الاسترداد، أو تعيين كلمة مرور جديدة. */
export function PasswordForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {mode === 'request' ? (
        <Field id="email" label="البريد الإلكتروني" error={err('email')}>
          <input
            {...fieldProps('email', err('email'))}
            type="email"
            dir="ltr"
            autoComplete="email"
            required
            className={`${inputClass} text-start`}
          />
        </Field>
      ) : (
        <>
          <Field id="password" label="كلمة المرور الجديدة" error={err('password')}>
            <input
              {...fieldProps('password', err('password'))}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
              className={`${inputClass} text-start`}
            />
          </Field>
          <Field id="confirm" label="أعد كتابة كلمة المرور" error={err('confirm')}>
            <input
              {...fieldProps('confirm', err('confirm'))}
              type="password"
              dir="ltr"
              autoComplete="new-password"
              required
              className={`${inputClass} text-start`}
            />
          </Field>
        </>
      )}
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButtonBlock}>
        {pending ? 'لحظة…' : mode === 'request' ? 'أرسل رابط الاسترداد' : 'حفظ كلمة المرور'}
      </button>
    </form>
  );
}
