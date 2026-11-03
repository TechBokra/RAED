'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButtonBlock } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Mode = 'login' | 'signup';

type Props = {
  mode: Mode;
  action: FormAction;
  next?: string;
};

export function AuthForm({ mode, action, next }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {mode === 'signup' ? (
        <Field id="fullName" label="الاسم الكامل" error={err('fullName')}>
          <input
            {...fieldProps('fullName', err('fullName'))}
            type="text"
            autoComplete="name"
            required
            className={inputClass}
          />
        </Field>
      ) : null}

      <Field
        id="email"
        label={mode === 'login' ? 'البريد الإلكتروني أو اسم الدخول' : 'البريد الإلكتروني'}
        error={err('email')}
      >
        <input
          {...fieldProps('email', err('email'))}
          type={mode === 'login' ? 'text' : 'email'}
          dir="ltr"
          autoComplete="email"
          required
          className={`${inputClass} text-start`}
        />
      </Field>

      <Field
        id="password"
        label="كلمة المرور"
        {...(mode === 'signup' ? { hint: '8 أحرف على الأقل.' } : {})}
        error={err('password')}
      >
        <input
          {...fieldProps('password', err('password'))}
          type="password"
          dir="ltr"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
          minLength={mode === 'signup' ? 8 : undefined}
          className={`${inputClass} text-start`}
        />
      </Field>

      <FormMessage state={state} />

      <button type="submit" disabled={pending} className={primaryButtonBlock}>
        {pending ? 'لحظة…' : mode === 'signup' ? 'إنشاء حساب ولي أمر' : 'تسجيل الدخول'}
      </button>
    </form>
  );
}
