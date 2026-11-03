'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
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
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'تعيين'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
