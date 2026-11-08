'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { PHRASE_BAND_LABELS, PHRASE_CONTEXT_LABELS } from '@/lib/engagement/labels';
import type { FormAction } from '@/lib/result';

export function EngagementConfigForm({
  action,
  weeklyGoal,
  windowDays,
  guideName,
  levelsText,
}: {
  action: FormAction;
  weeklyGoal: number;
  windowDays: number;
  guideName: string;
  levelsText: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const goalErr = fieldErrorOf(state, 'weeklyGoal');
  const winErr = fieldErrorOf(state, 'windowDays');
  const lvErr = fieldErrorOf(state, 'levels');
  const nameErr = fieldErrorOf(state, 'guideName');
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field
        id="weeklyGoal"
        label="الهدف الأسبوعي (عدد الأنشطة)"
        hint="من 1 إلى 6. عند بلوغه يأخذ الطفل مكافأة الهدف مرة في الأسبوع"
        error={goalErr}
      >
        <input
          {...fieldProps('weeklyGoal', goalErr)}
          type="number"
          inputMode="numeric"
          min={1}
          max={6}
          defaultValue={weeklyGoal}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field
        id="windowDays"
        label="مهلة الإجابة (أيام)"
        hint="من 1 إلى 7. المدة التي يبقى فيها النشاط متاحًا بعد يومه"
        error={winErr}
      >
        <input
          {...fieldProps('windowDays', winErr)}
          type="number"
          inputMode="numeric"
          min={1}
          max={7}
          defaultValue={windowDays}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field
        id="guideName"
        label="اسم المرشد"
        hint="الاسم الذي تظهر به عبارات الترحيب والتشجيع للطفل (حتى 20 حرفًا)"
        error={nameErr}
      >
        <input
          {...fieldProps('guideName', nameErr)}
          type="text"
          maxLength={20}
          defaultValue={guideName}
          className={inputClass}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field
          id="levels"
          label="المستويات"
          hint="سطر لكل مستوى بصيغة: الاسم | النسبة. الأول 0 والنسب تصاعدية (نسبة اكتمال الخطة)"
          error={lvErr}
        >
          <textarea
            {...fieldProps('levels', lvErr)}
            rows={7}
            defaultValue={levelsText}
            className={`${inputClass} font-mono`}
            dir="rtl"
          />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'حفظ الإعدادات'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function PointsRuleForm({
  action,
  ruleKey,
  label,
  points,
  active,
}: {
  action: FormAction;
  ruleKey: string;
  label: string;
  points: number;
  active: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = fieldErrorOf(state, 'points');
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3" noValidate>
      <input type="hidden" name="key" value={ruleKey} />
      <div className="min-w-48 flex-1">
        <p className="font-semibold">{label}</p>
        <p className="text-xs text-raed-green/70">{ruleKey}</p>
      </div>
      <Field id={`points-${ruleKey}`} label="النقاط" error={err}>
        <input
          {...fieldProps(`points-${ruleKey}`, err)}
          name="points"
          type="number"
          inputMode="numeric"
          min={0}
          max={500}
          defaultValue={points}
          className={`${inputClass} w-24 text-start`}
        />
      </Field>
      <label className="flex items-center gap-2 pb-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={active} />
        مفعّلة
      </label>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

export function PhraseForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, null);
  const ctxErr = fieldErrorOf(state, 'context');
  const bodyErr = fieldErrorOf(state, 'body');
  return (
    <form action={formAction} className="grid max-w-xl gap-4" noValidate>
      <Field id="context" label="المناسبة" error={ctxErr}>
        <select {...fieldProps('context', ctxErr)} defaultValue="welcome" className={inputClass}>
          {Object.entries(PHRASE_CONTEXT_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="ageBand"
        label="الفئة العمرية"
        hint="اتركها «كل الأعمار» لعبارة تناسب الجميع، أو اختر فئة لنبرة تخصها"
      >
        <select name="ageBand" id="ageBand" defaultValue="" className={inputClass}>
          <option value="">كل الأعمار</option>
          {Object.entries(PHRASE_BAND_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="body"
        label="العبارة"
        hint="جملة قصيرة ثابتة (حتى 200 حرف)، لا أسماء ولا بيانات"
        error={bodyErr}
      >
        <input {...fieldProps('body', bodyErr)} maxLength={200} className={inputClass} />
      </Field>
      <div>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : 'إضافة العبارة'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EngagementItemForm({
  action,
  programSessionId,
  kind,
  label,
  initialBody,
  placeholder,
}: {
  action: FormAction;
  programSessionId: string;
  kind: 'mission' | 'preview';
  label: string;
  initialBody: string;
  placeholder: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = fieldErrorOf(state, 'body');
  const id = `body-${kind}-${programSessionId}`;
  return (
    <form action={formAction} className="space-y-2" noValidate>
      <input type="hidden" name="programSessionId" value={programSessionId} />
      <input type="hidden" name="kind" value={kind} />
      <Field id={id} label={label} error={err}>
        <textarea
          {...fieldProps(id, err)}
          name="body"
          rows={3}
          maxLength={600}
          defaultValue={initialBody}
          placeholder={placeholder}
          className={inputClass}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          name="status"
          value="published"
          disabled={pending}
          className={primaryButton}
        >
          {pending ? 'لحظة…' : 'حفظ ونشر'}
        </button>
        <button
          type="submit"
          name="status"
          value="draft"
          disabled={pending}
          className="rounded-lg border border-raed-green/30 px-4 py-2 text-sm font-semibold text-raed-green transition hover:bg-raed-sand/50 disabled:opacity-50"
        >
          حفظ كمسودة
        </button>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function SeasonForm({
  action,
  initial,
}: {
  action: FormAction;
  initial?: { id: string; name: string; startsOn: string; endsOn: string; message: string };
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const nameErr = fieldErrorOf(state, 'name');
  const fromErr = fieldErrorOf(state, 'startsOn');
  const toErr = fieldErrorOf(state, 'endsOn');
  const msgErr = fieldErrorOf(state, 'message');
  return (
    <form action={formAction} className="grid max-w-2xl gap-4 sm:grid-cols-2" noValidate>
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="sm:col-span-2">
        <Field id="name" label="اسم الموسم" hint="مثل: شهر رمضان، العطلة الصيفية" error={nameErr}>
          <input
            {...fieldProps('name', nameErr)}
            maxLength={60}
            defaultValue={initial?.name ?? ''}
            className={inputClass}
          />
        </Field>
      </div>
      <Field id="startsOn" label="يبدأ في" hint="بتوقيت القاهرة" error={fromErr}>
        <input
          {...fieldProps('startsOn', fromErr)}
          type="date"
          defaultValue={initial?.startsOn ?? ''}
          className={`${inputClass} text-start`}
        />
      </Field>
      <Field id="endsOn" label="ينتهي في (شامل)" hint="حتى 120 يومًا من البداية" error={toErr}>
        <input
          {...fieldProps('endsOn', toErr)}
          type="date"
          defaultValue={initial?.endsOn ?? ''}
          className={`${inputClass} text-start`}
        />
      </Field>
      <div className="sm:col-span-2">
        <Field
          id="message"
          label="رسالة الموسم للطفل (اختيارية)"
          hint="جملة قصيرة ثابتة تظهر في بطاقة رحلته خلال الموسم، بلا أسماء ولا بيانات"
          error={msgErr}
        >
          <input
            {...fieldProps('message', msgErr)}
            maxLength={200}
            defaultValue={initial?.message ?? ''}
            className={inputClass}
          />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : initial ? 'حفظ التعديل' : 'إضافة الموسم'}
        </button>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
