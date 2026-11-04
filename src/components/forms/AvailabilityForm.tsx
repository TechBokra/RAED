'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { compactInputClass, primaryButton } from '@/components/ui/styles';
import { WEEKDAYS } from '@/lib/enrollment/schemas';
import {
  type AvailabilityWindow,
  windowFieldName,
  WINDOWS_PER_DAY,
  windowValue,
} from '@/lib/instructor/availability';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; schedule: AvailabilityWindow[] };

export function AvailabilityForm({ action, schedule }: Props) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className="space-y-4">
      <ul className="divide-y divide-raed-green/10 rounded-2xl border border-raed-green/10 bg-white">
        {WEEKDAYS.map(({ value: day, label }) => (
          <li key={day} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <span className="w-20 text-sm font-bold">{label}</span>
            {Array.from({ length: WINDOWS_PER_DAY }, (_, i) => (
              <div key={i} className="flex items-center gap-2 text-sm">
                <label htmlFor={windowFieldName('from', day, i)} className="sr-only">
                  {label}: من (الفترة {i + 1})
                </label>
                <input
                  id={windowFieldName('from', day, i)}
                  type="time"
                  name={windowFieldName('from', day, i)}
                  defaultValue={windowValue(schedule, day, i, 'from')}
                  dir="ltr"
                  className={`${compactInputClass} w-28`}
                />
                <span aria-hidden="true">إلى</span>
                <label htmlFor={windowFieldName('to', day, i)} className="sr-only">
                  {label}: إلى (الفترة {i + 1})
                </label>
                <input
                  id={windowFieldName('to', day, i)}
                  type="time"
                  name={windowFieldName('to', day, i)}
                  defaultValue={windowValue(schedule, day, i, 'to')}
                  dir="ltr"
                  className={`${compactInputClass} w-28`}
                />
              </div>
            ))}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ أوقاتي'}
        </button>
      </div>
      <FormMessage state={state} showFieldErrors />
    </form>
  );
}
