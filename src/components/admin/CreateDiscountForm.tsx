'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction };

export function CreateDiscountForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field id="code" label="الكود (إنجليزي)" error={err('code')}>
        <input
          {...fieldProps('code', err('code'))}
          dir="ltr"
          required
          className={`${inputClass} text-start uppercase`}
        />
      </Field>
      <Field id="kind" label="نوع الخصم" error={err('kind')}>
        <select {...fieldProps('kind', err('kind'))} defaultValue="percent" className={inputClass}>
          <option value="percent">نسبة مئوية %</option>
          <option value="fixed">مبلغ ثابت (جنيه)</option>
        </select>
      </Field>
      <Field id="value" label="القيمة" error={err('value')}>
        <input
          {...fieldProps('value', err('value'))}
          type="number"
          step="0.01"
          min="0.01"
          required
          dir="ltr"
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="maxUses" label="أقصى عدد استخدامات" optional error={err('maxUses')}>
        <input
          {...fieldProps('maxUses', err('maxUses'))}
          type="number"
          min="1"
          step="1"
          dir="ltr"
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="maxPerGuardian" label="مرات الاستخدام لكل ولي أمر" error={err('maxPerGuardian')}>
        <select
          {...fieldProps('maxPerGuardian', err('maxPerGuardian'))}
          defaultValue="1"
          className={inputClass}
        >
          <option value="1">مرة واحدة</option>
          <option value="2">مرتان</option>
          <option value="3">ثلاث مرات</option>
          <option value="unlimited">بلا حد</option>
        </select>
      </Field>
      <Field id="validFrom" label="يبدأ من يوم" optional error={err('validFrom')}>
        <input
          {...fieldProps('validFrom', err('validFrom'))}
          type="date"
          dir="ltr"
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="validUntil" label="ينتهي في نهاية يوم" optional error={err('validUntil')}>
        <input
          {...fieldProps('validUntil', err('validUntil'))}
          type="date"
          dir="ltr"
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="note" label="ملاحظة داخلية" optional error={err('note')}>
        <input {...fieldProps('note', err('note'))} maxLength={300} className={inputClass} />
      </Field>
      <div className="space-y-2 sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'أنشئ الكود'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
