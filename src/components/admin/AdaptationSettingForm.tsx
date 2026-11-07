'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { MAX_PERCENT_RANGE } from '@/lib/curriculum/adaptation';
import type { FormAction } from '@/lib/result';

export function AdaptationSettingForm({ action, value }: { action: FormAction; value: number }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = fieldErrorOf(state, 'maxPercent');
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3" noValidate>
      <Field
        id="maxPercent"
        label="أقصى نسبة جلسات يجوز تكييفها (%)"
        hint={`من ${MAX_PERCENT_RANGE.min} إلى ${MAX_PERCENT_RANGE.max}. 0 يوقف الاستبدال`}
        error={err}
      >
        <input
          {...fieldProps('maxPercent', err)}
          type="number"
          inputMode="numeric"
          min={MAX_PERCENT_RANGE.min}
          max={MAX_PERCENT_RANGE.max}
          defaultValue={value}
          className={`${inputClass} text-start`}
        />
      </Field>
      <div className="sm:col-span-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ النسبة'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
