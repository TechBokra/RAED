'use client';

import { useActionState } from 'react';
import type { AuthFormState } from '@/actions/auth';

type Mode = 'login' | 'signup';

type Props = {
  mode: Mode;
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
  next?: string;
};

const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-raed-green outline-none transition focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30 aria-[invalid=true]:border-red-500';

export function AuthForm({ mode, action, next }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const success = state && state.success ? state.data.message : null;

  const fieldError = (name: string) => (error?.field === name ? error.error : null);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {next ? <input type="hidden" name="next" value={next} /> : null}

      {mode === 'signup' ? (
        <div>
          <label htmlFor="fullName" className="mb-1.5 block text-sm font-semibold">
            الاسم الكامل
          </label>
          <input
            id="fullName"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            className={inputClass}
            aria-invalid={fieldError('fullName') ? true : undefined}
            aria-describedby={fieldError('fullName') ? 'fullName-error' : undefined}
          />
          {fieldError('fullName') ? (
            <p id="fullName-error" className="mt-1.5 text-sm text-red-600">
              {fieldError('fullName')}
            </p>
          ) : null}
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-semibold">
          {mode === 'login' ? 'البريد الإلكتروني أو اسم الدخول' : 'البريد الإلكتروني'}
        </label>
        <input
          id="email"
          name="email"
          type={mode === 'login' ? 'text' : 'email'}
          dir="ltr"
          autoComplete="email"
          required
          className={`${inputClass} text-start`}
          aria-invalid={fieldError('email') ? true : undefined}
          aria-describedby={fieldError('email') ? 'email-error' : undefined}
        />
        {fieldError('email') ? (
          <p id="email-error" className="mt-1.5 text-sm text-red-600">
            {fieldError('email')}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-semibold">
          كلمة المرور
        </label>
        <input
          id="password"
          name="password"
          type="password"
          dir="ltr"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
          minLength={mode === 'signup' ? 8 : undefined}
          className={`${inputClass} text-start`}
          aria-invalid={fieldError('password') ? true : undefined}
          aria-describedby={fieldError('password') ? 'password-error' : undefined}
        />
        {mode === 'signup' ? (
          <p className="mt-1.5 text-xs text-raed-green/70">8 أحرف على الأقل.</p>
        ) : null}
        {fieldError('password') ? (
          <p id="password-error" className="mt-1.5 text-sm text-red-600">
            {fieldError('password')}
          </p>
        ) : null}
      </div>

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm text-raed-green">
          {success}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-white transition hover:bg-raed-orange-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'لحظة…' : mode === 'signup' ? 'إنشاء حساب ولي أمر' : 'تسجيل الدخول'}
      </button>
    </form>
  );
}
