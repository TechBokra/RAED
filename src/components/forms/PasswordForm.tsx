'use client';

import { useActionState } from 'react';
import type { AuthFormState } from '@/actions/auth';

type Props = {
  mode: 'request' | 'update';
  action: (prev: AuthFormState, formData: FormData) => Promise<AuthFormState>;
};

const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-raed-green outline-none transition focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30 aria-[invalid=true]:border-red-500';

function Field({
  id,
  label,
  type,
  autoComplete,
  error,
  ltr = true,
}: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  error: string | null;
  ltr?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        {...(ltr ? { dir: 'ltr' } : {})}
        autoComplete={autoComplete}
        required
        className={`${inputClass} text-start`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** نموذج طلب رابط الاسترداد، أو تعيين كلمة مرور جديدة. */
export function PasswordForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const success = state && state.success ? state.data.message : null;
  const fieldError = (n: string) => (error?.field === n ? error.error : null);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {mode === 'request' ? (
        <Field
          id="email"
          label="البريد الإلكتروني"
          type="email"
          autoComplete="email"
          error={fieldError('email')}
        />
      ) : (
        <>
          <Field
            id="password"
            label="كلمة المرور الجديدة"
            type="password"
            autoComplete="new-password"
            error={fieldError('password')}
          />
          <Field
            id="confirm"
            label="أعد كتابة كلمة المرور"
            type="password"
            autoComplete="new-password"
            error={fieldError('confirm')}
          />
        </>
      )}
      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm">
          {success}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-white transition hover:bg-raed-orange-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'لحظة…' : mode === 'request' ? 'أرسل رابط الاسترداد' : 'حفظ كلمة المرور'}
      </button>
    </form>
  );
}
