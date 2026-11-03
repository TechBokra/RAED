'use client';

import { useActionState } from 'react';
import type { InstructorAdminState } from '@/actions/admin-instructors';

type Props = {
  action: (prev: InstructorAdminState, formData: FormData) => Promise<InstructorAdminState>;
  candidates: Array<{ id: string; fullName: string }>;
};

const inputClass =
  'w-full rounded-lg border border-raed-green/20 bg-white px-3 py-2 text-sm outline-none focus:border-raed-orange';

export function PromoteInstructorForm({ action, candidates }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const error = state && !state.success ? state : null;

  if (candidates.length === 0) {
    return (
      <p className="text-sm text-raed-green/70">
        لا حسابات متاحة للترقية. اطلب من المدرب أن يسجّل حسابًا من صفحة إنشاء الحساب أولًا.
      </p>
    );
  }

  return (
    <form
      action={formAction}
      className="grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
    >
      <div>
        <label htmlFor="userId" className="mb-1 block text-xs font-semibold">
          الحساب
        </label>
        <select id="userId" name="userId" defaultValue="" required className={inputClass}>
          <option value="" disabled>
            اختر حسابًا
          </option>
          {candidates.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="displayName" className="mb-1 block text-xs font-semibold">
          الاسم الظاهر لأولياء الأمور
        </label>
        <input id="displayName" name="displayName" required className={inputClass} />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-4 py-2 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'إضافة مدرب'}
      </button>
      {error ? (
        <p role="alert" className="text-xs text-red-600 sm:col-span-3">
          {error.error}
        </p>
      ) : null}
      {state && state.success ? (
        <p role="status" className="text-xs text-raed-green-muted sm:col-span-3">
          {state.data.message}
        </p>
      ) : null}
    </form>
  );
}
