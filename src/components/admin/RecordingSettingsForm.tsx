'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import {
  RECORDING_MAX_DAYS,
  RECORDING_MIN_DAYS,
  type RecordingConfig,
} from '@/lib/recording/policy';
import type { FormAction } from '@/lib/result';

export function RecordingSettingsForm({
  action,
  value,
}: {
  action: FormAction;
  value: RecordingConfig;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field id="enabled" label="تسجيل الجلسات" error={err('enabled')}>
        <select
          {...fieldProps('enabled', err('enabled'))}
          defaultValue={String(value.enabled)}
          className={inputClass}
        >
          <option value="false">مغلق (لا تُسجَّل أي جلسة)</option>
          <option value="true">مفتوح (يُسجَّل لمن وافق ولي أمره)</option>
        </select>
      </Field>
      <Field
        id="retentionDays"
        label="مدة الحفظ (أيام)"
        hint={`من ${RECORDING_MIN_DAYS} إلى ${RECORDING_MAX_DAYS}. تُحسب من بداية التسجيل، ثم يُحذف تلقائيًا.`}
        error={err('retentionDays')}
      >
        <input
          {...fieldProps('retentionDays', err('retentionDays'))}
          type="number"
          inputMode="numeric"
          min={RECORDING_MIN_DAYS}
          max={RECORDING_MAX_DAYS}
          defaultValue={value.retentionDays}
          className={`${inputClass} text-start`}
        />
      </Field>
      <div className="space-y-2 sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
