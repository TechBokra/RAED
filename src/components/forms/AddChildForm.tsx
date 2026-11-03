'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButtonBlock } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
};

export function AddChildForm({ action }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <Field id="fullName" label="اسم الابن" error={err('fullName')}>
        <input
          {...fieldProps('fullName', err('fullName'))}
          type="text"
          required
          className={inputClass}
        />
      </Field>

      <Field
        id="birthDate"
        label="تاريخ الميلاد"
        hint="منه نحدد الفئة العمرية المناسبة. لا نطلب عنوانًا ولا مدرسة ولا هاتفًا للطفل."
        error={err('birthDate')}
      >
        <input
          {...fieldProps('birthDate', err('birthDate'))}
          type="date"
          dir="ltr"
          required
          className={`${inputClass} text-start`}
        />
      </Field>

      <Field id="gender" label="الجنس" optional error={err('gender')}>
        <select {...fieldProps('gender', err('gender'))} defaultValue="" className={inputClass}>
          <option value="">بدون تحديد</option>
          <option value="male">ذكر</option>
          <option value="female">أنثى</option>
        </select>
      </Field>

      <FormMessage state={state} />

      <button type="submit" disabled={pending} className={primaryButtonBlock}>
        {pending ? 'لحظة…' : 'إضافة الابن'}
      </button>
    </form>
  );
}
