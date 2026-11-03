'use client';

import { useActionState } from 'react';
import type { InstructorAdminState } from '@/actions/admin-instructors';

type Props = {
  action: (prev: InstructorAdminState, formData: FormData) => Promise<InstructorAdminState>;
  enrollmentId: string;
  instructors: Array<{ id: string; displayName: string }>;
};

export function AssignInstructorForm({ action, enrollmentId, instructors }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  if (instructors.length === 0) {
    return (
      <p className="text-xs text-raed-green/70">
        لا مدربين مفعّلين بعد. أضف مدربًا واعتمده من صفحة المدربين.
      </p>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <div>
        <label htmlFor={`inst-${enrollmentId}`} className="mb-1 block text-xs font-semibold">
          عيّن مدربًا
        </label>
        <select
          id={`inst-${enrollmentId}`}
          name="instructorId"
          defaultValue=""
          required
          className="rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm"
        >
          <option value="" disabled>
            اختر
          </option>
          {instructors.map((i) => (
            <option key={i.id} value={i.id}>
              {i.displayName}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white hover:bg-raed-green-light disabled:opacity-50"
      >
        {pending ? 'لحظة…' : 'تعيين'}
      </button>
      {state && !state.success ? (
        <span role="alert" className="text-xs text-red-600">
          {state.error}
        </span>
      ) : null}
      {state && state.success ? (
        <span role="status" className="text-xs text-raed-green-muted">
          {state.data.message}
        </span>
      ) : null}
    </form>
  );
}
