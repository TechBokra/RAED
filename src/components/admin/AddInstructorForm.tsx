'use client';

import { useActionState } from 'react';

import { CredentialsBox } from '@/components/admin/CredentialsBox';
import { compactInputClass } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

/**
 * إضافة مدرب بحساب جديد مباشرة: يُنشأ الحساب مؤكَّدًا بسر مؤقت يظهر مرة واحدة مع زر واتساب،
 * ويدخل المدرب حالة «بانتظار التدريب». الإجراء نفسه إجراء إنشاء المستخدم بدور «مدرب».
 */
export function AddInstructorForm({ action }: { action: FormAction<AdminPayload> }) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const fieldError = (n: string) => (error?.field === n ? error.error : null);

  return (
    <form action={formAction} className="max-w-xl space-y-3" noValidate>
      <input type="hidden" name="role" value="instructor" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="ai-fullName" className="mb-1 block text-xs font-semibold">
            الاسم الكامل
          </label>
          <input id="ai-fullName" name="fullName" required className={compactInputClass} />
          {fieldError('fullName') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('fullName')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="ai-email" className="mb-1 block text-xs font-semibold">
            البريد الإلكتروني
          </label>
          <input
            id="ai-email"
            name="email"
            type="email"
            dir="ltr"
            required
            className={`${compactInputClass} text-start`}
          />
          {fieldError('email') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('email')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="ai-phone" className="mb-1 block text-xs font-semibold">
            واتساب (اختياري)
          </label>
          <input
            id="ai-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            dir="ltr"
            placeholder="01012345678"
            className={`${compactInputClass} text-start`}
          />
          {fieldError('phone') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('phone')}</p>
          ) : null}
        </div>
      </div>
      {error && !error.field ? (
        <p role="alert" className="text-sm text-red-600">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <>
          <p role="status" className="text-sm text-raed-green-muted">
            {state.data.message}
          </p>
          {state.data.credentials ? <CredentialsBox credentials={state.data.credentials} /> : null}
        </>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'إضافة المدرب'}
      </button>
    </form>
  );
}
