'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import {
  type CostsConfig,
  GATEWAY_METHOD_LABELS,
  GATEWAY_METHODS,
  type InstallmentsConfig,
  type PaymentsConfig,
} from '@/lib/finance/model';
import type { FormAction } from '@/lib/result';

const numberClass = `${inputClass} text-start`;

function SubmitRow({
  pending,
  label,
  state,
}: {
  pending: boolean;
  label: string;
  state: Parameters<typeof FormMessage>[0]['state'];
}) {
  return (
    <div className="space-y-2 sm:col-span-2">
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : label}
      </button>
      <FormMessage state={state} />
    </div>
  );
}

export function InstallmentsForm({
  action,
  value,
}: {
  action: FormAction;
  value: InstallmentsConfig;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field id="enabled" label="الدفع على أقساط للأولياء" error={err('enabled')}>
        <select
          {...fieldProps('enabled', err('enabled'))}
          defaultValue={String(value.enabled)}
          className={inputClass}
        >
          <option value="false">مغلق (دفعة كاملة فقط)</option>
          <option value="true">مفتوح (يختار ولي الأمر نموذجًا)</option>
        </select>
      </Field>
      <Field id="autoPause" label="إيقاف الاشتراك تلقائيًا عند التأخر" error={err('autoPause')}>
        <select
          {...fieldProps('autoPause', err('autoPause'))}
          defaultValue={String(value.autoPause)}
          className={inputClass}
        >
          <option value="false">لا (تنبيه فقط)</option>
          <option value="true">نعم بعد انقضاء المهلة</option>
        </select>
      </Field>
      <Field id="graceDays" label="مهلة التأخير بعد الموعد (أيام)" error={err('graceDays')}>
        <input
          {...fieldProps('graceDays', err('graceDays'))}
          type="number"
          min="0"
          max="60"
          step="1"
          dir="ltr"
          defaultValue={value.graceDays}
          className={numberClass}
        />
      </Field>
      <Field
        id="remindDaysBefore"
        label="التذكير قبل الموعد بـ (أيام)"
        error={err('remindDaysBefore')}
      >
        <input
          {...fieldProps('remindDaysBefore', err('remindDaysBefore'))}
          type="number"
          min="0"
          max="30"
          step="1"
          dir="ltr"
          defaultValue={value.remindDaysBefore}
          className={numberClass}
        />
      </Field>
      <SubmitRow pending={pending} label="حفظ إعدادات الأقساط" state={state} />
    </form>
  );
}

export function CostsForm({ action, value }: { action: FormAction; value: CostsConfig }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field
        id="trainerSessionRate"
        label="أجر المدرب للجلسة (جنيه)"
        error={err('trainerSessionRate')}
      >
        <input
          {...fieldProps('trainerSessionRate', err('trainerSessionRate'))}
          type="number"
          min="0"
          step="0.01"
          dir="ltr"
          defaultValue={value.trainerSessionRate}
          className={numberClass}
        />
      </Field>
      <Field
        id="supervisorSessionRate"
        label="تكلفة الإشراف للجلسة (جنيه)"
        error={err('supervisorSessionRate')}
      >
        <input
          {...fieldProps('supervisorSessionRate', err('supervisorSessionRate'))}
          type="number"
          min="0"
          step="0.01"
          dir="ltr"
          defaultValue={value.supervisorSessionRate}
          className={numberClass}
        />
      </Field>
      <SubmitRow pending={pending} label="حفظ الأجور" state={state} />
    </form>
  );
}

export function PaymentsForm({ action, value }: { action: FormAction; value: PaymentsConfig }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field id="provider" label="مزوّد الدفع" error={err('provider')}>
        <select
          {...fieldProps('provider', err('provider'))}
          defaultValue={value.provider}
          className={inputClass}
        >
          <option value="manual">تحويل وإيصال (الوضع الحالي)</option>
          <option value="xpay">بوابة XPay (لا تُفعَّل قبل جاهزية المنصة)</option>
        </select>
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">طرق البوابة عند تفعيل XPay</legend>
        {GATEWAY_METHODS.map((m) => (
          <label key={m} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="methods"
              value={m}
              defaultChecked={value.methods.includes(m)}
            />
            <span>{GATEWAY_METHOD_LABELS[m]}</span>
          </label>
        ))}
        {err('methods') ? <p className="text-sm text-red-600">{err('methods')}</p> : null}
      </fieldset>
      <SubmitRow pending={pending} label="حفظ إعدادات البوابة" state={state} />
    </form>
  );
}

export function SchemeForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-3" noValidate>
      <Field id="name" label="اسم النموذج" error={err('name')}>
        <input
          {...fieldProps('name', err('name'))}
          required
          maxLength={60}
          placeholder="ثلاث دفعات"
          className={inputClass}
        />
      </Field>
      <Field id="percents" label="النسب (مجموعها 100)" error={err('percents')}>
        <input
          {...fieldProps('percents', err('percents'))}
          required
          dir="ltr"
          placeholder="40 30 30"
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="intervalDays" label="الفاصل بين الأقساط (أيام)" error={err('intervalDays')}>
        <input
          {...fieldProps('intervalDays', err('intervalDays'))}
          type="number"
          min="7"
          max="120"
          step="1"
          dir="ltr"
          defaultValue={30}
          className={numberClass}
        />
      </Field>
      <div className="space-y-2 sm:col-span-3">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'أضف النموذج'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
