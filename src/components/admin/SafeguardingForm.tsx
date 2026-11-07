'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import {
  ESCALATION_MAX_HOURS,
  ESCALATION_MIN_HOURS,
  type SafeguardingConfig,
} from '@/lib/safeguarding/policy';

export function SafeguardingForm({
  action,
  value,
  officers,
}: {
  action: FormAction;
  value: SafeguardingConfig;
  officers: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field
        id="officerId"
        label="مسؤول حماية الطفل"
        hint="يُسنَد إليه كل بلاغ عاجل. يظهر هنا من يملك صلاحية البلاغات فقط."
        error={err('officerId')}
      >
        <select
          {...fieldProps('officerId', err('officerId'))}
          defaultValue={value.officerId ?? ''}
          className={inputClass}
        >
          <option value="">— لم يُعيَّن بعد —</option>
          {officers.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="escalationHours"
        label="مهلة بدء المتابعة للبلاغ العاجل (ساعات)"
        hint={`من ${ESCALATION_MIN_HOURS} إلى ${ESCALATION_MAX_HOURS}. بعدها يُعلَّم البلاغ العاجل المفتوح «تجاوز المهلة».`}
        error={err('escalationHours')}
      >
        <input
          {...fieldProps('escalationHours', err('escalationHours'))}
          type="number"
          inputMode="numeric"
          min={ESCALATION_MIN_HOURS}
          max={ESCALATION_MAX_HOURS}
          defaultValue={value.escalationHours}
          className={`${inputClass} text-start`}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field
          id="notifyGuardianOnRed"
          label="في حالة الخطر الوشيك (الحمراء)"
          hint="الأحوط ألا يُبلَّغ تلقائيًا، فقد يكون مصدر الخطر من الأسرة. القرار للمسؤول حالة بحالة."
          error={err('notifyGuardianOnRed')}
        >
          <select
            {...fieldProps('notifyGuardianOnRed', err('notifyGuardianOnRed'))}
            defaultValue={String(value.notifyGuardianOnRed)}
            className={inputClass}
          >
            <option value="false">لا يُبلَّغ ولي الأمر تلقائيًا (القرار للمسؤول)</option>
            <option value="true">يُبلَّغ ولي الأمر تلقائيًا عند التصنيف</option>
          </select>
        </Field>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
