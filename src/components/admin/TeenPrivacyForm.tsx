'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import {
  TEEN_DOMAIN_OPTIONS,
  TEEN_MAX_AGE,
  TEEN_MIN_AGE,
  type TeenPrivacyConfig,
} from '@/lib/privacy/teen-policy';
import type { FormAction } from '@/lib/result';

export function TeenPrivacyForm({
  action,
  value,
}: {
  action: FormAction;
  value: TeenPrivacyConfig;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field id="enabled" label="سرية المراهق" error={err('enabled')}>
        <select
          {...fieldProps('enabled', err('enabled'))}
          defaultValue={String(value.enabled)}
          className={inputClass}
        >
          <option value="true">مفعّلة</option>
          <option value="false">موقوفة (يرى ولي الأمر كل شيء)</option>
        </select>
      </Field>
      <Field
        id="fromAge"
        label="تبدأ من عمر (سنة)"
        hint={`من ${TEEN_MIN_AGE} إلى ${TEEN_MAX_AGE}. تنطبق على من بلغ هذا العمر فما فوق.`}
        error={err('fromAge')}
      >
        <input
          {...fieldProps('fromAge', err('fromAge'))}
          type="number"
          inputMode="numeric"
          min={TEEN_MIN_AGE}
          max={TEEN_MAX_AGE}
          defaultValue={value.fromAge}
          className={`${inputClass} text-start`}
        />
      </Field>
      <fieldset className="space-y-2 sm:col-span-2">
        <legend className="mb-1.5 text-sm font-semibold">
          المجالات التي لا يرى ولي الأمر إجابات المراهق فيها
        </legend>
        <div className="flex flex-wrap gap-4">
          {TEEN_DOMAIN_OPTIONS.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="domains"
                value={o.value}
                defaultChecked={value.domains.includes(o.value)}
              />
              {o.label}
            </label>
          ))}
        </div>
        {err('domains') ? <p className="text-sm text-red-700">{err('domains')}</p> : null}
      </fieldset>
      <div className="space-y-2 sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
