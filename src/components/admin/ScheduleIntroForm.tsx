'use client';

import { useActionState } from 'react';

import { InlineMessage } from '@/components/ui/FormMessage';
import { compactInputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
  requestId: string;
  instructors: { id: string; displayName: string }[];
  rescheduling: boolean;
};

/** جدولة الجلسة التعريفية: مدرب نشط، موعد بتوقيت القاهرة، ورابط https اختياري. */
export function ScheduleIntroForm({ action, requestId, instructors, rescheduling }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="requestId" value={requestId} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-xs font-semibold">
          المدرب
          <select
            name="instructorId"
            required
            defaultValue=""
            className={`${compactInputClass} mt-1`}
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
        </label>
        <label className="text-xs font-semibold">
          الموعد (توقيت القاهرة)
          <input
            name="scheduledLocal"
            type="datetime-local"
            required
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <label className="min-w-0 flex-1 text-xs font-semibold">
          رابط الجلسة (اختياري)
          <input
            name="meetingUrl"
            type="url"
            dir="ltr"
            placeholder="https://"
            maxLength={500}
            className={`${compactInputClass} mt-1`}
          />
        </label>
        <button
          type="submit"
          disabled={pending || instructors.length === 0}
          className={smallPrimaryButton}
        >
          {rescheduling ? 'تعديل الموعد' : 'جدولة'}
        </button>
      </div>
      {instructors.length === 0 ? (
        <p className="text-xs text-raed-green/70">
          لا مدربين نشطين بعد؛ فعّل مدربًا من صفحة المدربين.
        </p>
      ) : null}
      <InlineMessage state={state} size="sm" />
    </form>
  );
}
