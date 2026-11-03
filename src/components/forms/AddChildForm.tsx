'use client';

import { useActionState } from 'react';
import type { ChildFormState } from '@/actions/children';

type Props = {
  action: (prev: ChildFormState, formData: FormData) => Promise<ChildFormState>;
};

const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-raed-green outline-none transition focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30 aria-[invalid=true]:border-red-500';

export function AddChildForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const fieldError = (name: string) => (error?.field === name ? error.error : null);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <div>
        <label htmlFor="fullName" className="mb-1.5 block text-sm font-semibold">
          اسم الابن
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          required
          className={inputClass}
          aria-invalid={fieldError('fullName') ? true : undefined}
        />
        {fieldError('fullName') ? (
          <p className="mt-1.5 text-sm text-red-600">{fieldError('fullName')}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="birthDate" className="mb-1.5 block text-sm font-semibold">
          تاريخ الميلاد
        </label>
        <input
          id="birthDate"
          name="birthDate"
          type="date"
          dir="ltr"
          required
          className={`${inputClass} text-start`}
          aria-invalid={fieldError('birthDate') ? true : undefined}
        />
        <p className="mt-1.5 text-xs text-raed-green/70">
          منه نحدد الفئة العمرية المناسبة. لا نطلب عنوانًا ولا مدرسة ولا هاتفًا للطفل.
        </p>
        {fieldError('birthDate') ? (
          <p className="mt-1.5 text-sm text-red-600">{fieldError('birthDate')}</p>
        ) : null}
      </div>

      <div>
        <label htmlFor="gender" className="mb-1.5 block text-sm font-semibold">
          الجنس <span className="font-normal text-raed-green/60">(اختياري)</span>
        </label>
        <select id="gender" name="gender" defaultValue="" className={inputClass}>
          <option value="">بدون تحديد</option>
          <option value="male">ذكر</option>
          <option value="female">أنثى</option>
        </select>
      </div>

      {error && !error.field ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          {error.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-raed-orange px-4 py-3 font-bold text-white transition hover:bg-raed-orange-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'لحظة…' : 'إضافة الابن'}
      </button>
    </form>
  );
}
