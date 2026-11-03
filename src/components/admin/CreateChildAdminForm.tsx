'use client';

import { useActionState } from 'react';
import type { AdminActionState } from '@/actions/admin-curriculum';

type Props = {
  action: (prev: AdminActionState, formData: FormData) => Promise<AdminActionState>;
  guardians: Array<{ id: string; fullName: string }>;
};

const inputClass =
  'w-full rounded-lg border border-raed-green/20 bg-white px-3 py-2 text-sm outline-none focus:border-raed-orange';

export function CreateChildAdminForm({ action, guardians }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;
  const fieldError = (n: string) => (error?.field === n ? error.error : null);

  if (guardians.length === 0) {
    return (
      <p className="text-sm text-raed-green/70">
        لا أولياء أمور بعد. أنشئ ولي أمر من صفحة «المستخدمون» أولًا.
      </p>
    );
  }

  return (
    <form action={formAction} className="max-w-xl space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="guardianId" className="mb-1 block text-xs font-semibold">
            ولي الأمر
          </label>
          <select id="guardianId" name="guardianId" defaultValue="" required className={inputClass}>
            <option value="" disabled>
              اختر
            </option>
            {guardians.map((g) => (
              <option key={g.id} value={g.id}>
                {g.fullName}
              </option>
            ))}
          </select>
          {fieldError('guardianId') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('guardianId')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="child-name" className="mb-1 block text-xs font-semibold">
            اسم الطفل
          </label>
          <input id="child-name" name="fullName" required className={inputClass} />
          {fieldError('fullName') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('fullName')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="child-birth" className="mb-1 block text-xs font-semibold">
            تاريخ الميلاد
          </label>
          <input
            id="child-birth"
            name="birthDate"
            type="date"
            dir="ltr"
            required
            className={`${inputClass} text-start`}
          />
          {fieldError('birthDate') ? (
            <p className="mt-1 text-xs text-red-600">{fieldError('birthDate')}</p>
          ) : null}
        </div>
        <div>
          <label htmlFor="child-gender" className="mb-1 block text-xs font-semibold">
            الجنس (اختياري)
          </label>
          <select id="child-gender" name="gender" defaultValue="" className={inputClass}>
            <option value="">بدون تحديد</option>
            <option value="male">ذكر</option>
            <option value="female">أنثى</option>
          </select>
        </div>
      </div>
      {error && !error.field ? (
        <p role="alert" className="text-sm text-red-600">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="text-sm text-raed-green-muted">
          {state.data.message}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'إضافة الطفل'}
      </button>
    </form>
  );
}
