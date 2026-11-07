'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import {
  FIRST_SESSIONS_RANGE,
  RATIO_RANGE,
  SAMPLE_RANGE,
  type SupervisionConfig,
} from '@/lib/quality/supervision';
import type { FormAction } from '@/lib/result';

export function SupervisionForm({
  action,
  value,
}: {
  action: FormAction;
  value: SupervisionConfig;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3" noValidate>
      <Field
        id="traineesPerSupervisor"
        label="مدربون لكل مشرف"
        hint={`من ${RATIO_RANGE.min} إلى ${RATIO_RANGE.max}`}
        error={err('traineesPerSupervisor')}
      >
        <input
          {...fieldProps('traineesPerSupervisor', err('traineesPerSupervisor'))}
          type="number"
          inputMode="numeric"
          min={RATIO_RANGE.min}
          max={RATIO_RANGE.max}
          defaultValue={value.traineesPerSupervisor}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field
        id="firstSessionsReviewed"
        label="الجلسات الأولى للمدرب"
        hint="تُراجَع جلسة واحدة منها على الأقل (0 للتعطيل)"
        error={err('firstSessionsReviewed')}
      >
        <input
          {...fieldProps('firstSessionsReviewed', err('firstSessionsReviewed'))}
          type="number"
          inputMode="numeric"
          min={FIRST_SESSIONS_RANGE.min}
          max={FIRST_SESSIONS_RANGE.max}
          defaultValue={value.firstSessionsReviewed}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field
        id="samplePercent"
        label="نسبة العينة بعدها (%)"
        hint="من جلساته اللاحقة تُراجَع عشوائيًا"
        error={err('samplePercent')}
      >
        <input
          {...fieldProps('samplePercent', err('samplePercent'))}
          type="number"
          inputMode="numeric"
          min={SAMPLE_RANGE.min}
          max={SAMPLE_RANGE.max}
          defaultValue={value.samplePercent}
          className={`${inputClass} text-start`}
        />
      </Field>
      <div className="sm:col-span-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ الإعداد'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
