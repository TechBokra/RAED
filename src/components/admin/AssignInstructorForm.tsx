'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { smallPrimaryButton } from '@/components/ui/styles';
import {
  type InstructorSuggestion,
  isIdealSuggestion,
  suggestionLabel,
} from '@/lib/instructor/availability';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  enrollmentId: string;
  instructors: Array<{ id: string; displayName: string }>;
  /** المدربون المعتمدون للخطة مرتبين بالأنسب؛ تُفضَّل على القائمة العامة إن توفرت. */
  suggestions?: InstructorSuggestion[] | null;
};

export function AssignInstructorForm({ action, enrollmentId, instructors, suggestions }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  if (suggestions && suggestions.length === 0) {
    return (
      <p className="text-xs text-raed-green/70">
        لا مدرب معتمد لمجالات هذه الخطة وفئتها بعد. اعتمد مدربًا من صفحة المدربين.
      </p>
    );
  }
  if (!suggestions && instructors.length === 0) {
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
          {suggestions
            ? suggestions.map((i) => (
                <option key={i.instructorId} value={i.instructorId}>
                  {isIdealSuggestion(i) ? '✓ ' : ''}
                  {suggestionLabel(i)}
                </option>
              ))
            : instructors.map((i) => (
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
