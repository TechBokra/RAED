'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, smallPrimaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import type { PlatformSettings } from '@/lib/settings/platform';

type Props = { action: FormAction; initial: PlatformSettings };

function NumberField({
  id,
  label,
  hint,
  value,
  error,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  error: string | null;
}) {
  return (
    <Field id={id} label={label} {...(hint ? { hint } : {})} error={error}>
      <input
        {...fieldProps(id, error)}
        type="number"
        inputMode="numeric"
        min={0}
        defaultValue={value}
        className={`${inputClass} tabular-nums`}
      />
    </Field>
  );
}

/** التواصل والسياسات: قيم تُبنى عليها الصفحات القانونية. تعديلها يغيّر النص المنشور فورًا. */
export function PlatformSettingsForm({ action, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="max-w-xl space-y-8" noValidate>
      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">التواصل</legend>
        <Field
          id="whatsapp"
          label="رقم واتساب المنصة"
          hint="يظهر للزوار في الصفحات القانونية، ويُذكر في رسائل بيانات الدخول. مثال: 01111606577 أو +201111606577."
          error={err('whatsapp')}
        >
          <input
            {...fieldProps('whatsapp', err('whatsapp'))}
            dir="ltr"
            inputMode="tel"
            defaultValue={initial.whatsapp ?? ''}
            className={`${inputClass} text-start`}
          />
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">الاسترداد</legend>
        <NumberField
          id="refundFullDays"
          label="أيام الاسترداد الكامل بعد أول جلسة"
          hint="الجلسة الأولى تجربة. اكتب 0 لإلغاء هذه الميزة (يبقى الاسترداد الكامل قبل أول جلسة)."
          value={initial.refundFullDays}
          error={err('refundFullDays')}
        />
        <NumberField
          id="refundProcessingDays"
          label="أيام عمل مراجعة طلب الاسترداد"
          value={initial.refundProcessingDays}
          error={err('refundProcessingDays')}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">الغياب عن الجلسة</legend>
        <Field
          id="noShowCounts"
          label="غاب الطالب دون إلغاء قبل 24 ساعة"
          hint="تأجيل الجلسة بـ24 ساعة قاعدة ثابتة في النظام ولا تُعدَّل من هنا."
          error={err('noShowCounts')}
        >
          <select
            {...fieldProps('noShowCounts', err('noShowCounts'))}
            defaultValue={String(initial.noShowCounts)}
            className={inputClass}
          >
            <option value="true">تُحتسب الجلسة منعقدة ولا تُعوَّض</option>
            <option value="false">لا تُحتسب وتُعاد جدولتها مرة واحدة</option>
          </select>
        </Field>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-bold">الاحتفاظ بالبيانات</legend>
        <NumberField
          id="retentionAccountMonths"
          label="الحساب والأطفال ونشاط التعلّم: أشهر بعد إغلاق الحساب"
          value={initial.retentionAccountMonths}
          error={err('retentionAccountMonths')}
        />
        <NumberField
          id="retentionFinancialYears"
          label="السجلات المالية والإيصالات: سنوات"
          value={initial.retentionFinancialYears}
          error={err('retentionFinancialYears')}
        />
        <NumberField
          id="retentionApplicantMonths"
          label="طلبات المدربين المرفوضة: أشهر"
          value={initial.retentionApplicantMonths}
          error={err('retentionApplicantMonths')}
        />
      </fieldset>

      <p className="rounded-xl bg-raed-sand/50 p-3 text-xs leading-relaxed text-raed-green/80">
        هذه القيم نموذج مقترح قبل المراجعة القانونية. عدّلها بما يناسبك؛ تظهر أرقامها فورًا في
        سياستي الاسترداد والخصوصية وشروط الاستخدام.
      </p>

      <FormMessage state={state} />
      <button
        type="submit"
        disabled={pending}
        className={`${smallPrimaryButton} px-5 py-2.5 text-base`}
      >
        {pending ? 'لحظة…' : 'حفظ الإعدادات'}
      </button>
    </form>
  );
}
