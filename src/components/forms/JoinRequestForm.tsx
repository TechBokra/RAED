'use client';

import { useActionState, useState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { ageBandLabel } from '@/lib/age';
import {
  AGE_BANDS,
  DEGREE_LABELS,
  DEGREES,
  DOMAINS,
  TECH_SKILL_LABELS,
  TECH_SKILLS,
} from '@/lib/join-requests/constants';
import { DOMAIN_LABELS } from '@/lib/labels';
import type { FormAction } from '@/lib/result';

function CheckGroup({
  name,
  legend,
  options,
  error,
  optional = false,
}: {
  name: string;
  legend: string;
  options: ReadonlyArray<{ value: string; label: string }>;
  error: string | null;
  optional?: boolean;
}) {
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className="mb-2 text-sm font-semibold">
        {legend}
        {optional ? <span className="font-normal text-raed-green/70"> (اختياري)</span> : null}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-raed-green/15 bg-white px-3 py-2 text-sm"
          >
            <input
              type="checkbox"
              name={name}
              value={o.value}
              className="h-5 w-5 accent-raed-orange"
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

const domainOptions = DOMAINS.map((d) => ({ value: d, label: DOMAIN_LABELS[d] ?? d }));
const bandOptions = AGE_BANDS.map((b) => ({ value: b, label: ageBandLabel(b) }));
const techOptions = TECH_SKILLS.map((t) => ({ value: t, label: TECH_SKILL_LABELS[t] ?? t }));

/** نموذج التقديم الإلكتروني للمدربين (عام). الإرسال لا ينشئ حسابًا: الإدارة تراجع وتقبل. */
export function JoinRequestForm({ action }: { action: FormAction }) {
  const [state, formAction, pending] = useActionState(action, null);
  const [hasExperience, setHasExperience] = useState<'yes' | 'no' | ''>('');
  const err = (n: string) => fieldErrorOf(state, n);

  if (state && state.success) {
    return (
      <div role="status" className="rounded-2xl bg-raed-sand p-6 text-center">
        <p className="text-lg font-extrabold">شكرًا لتقديمك</p>
        <p className="mt-2 leading-relaxed">{state.data.message}</p>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-8 text-start" noValidate>
      {/* مصيدة للروبوتات: لا يراها المستخدم ولا يملؤها. */}
      <div aria-hidden="true" className="sr-only">
        <label>
          الموقع
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-lg font-extrabold">البيانات الشخصية</legend>
        <Field id="fullName" label="الاسم الكامل" error={err('fullName')}>
          <input
            {...fieldProps('fullName', err('fullName'))}
            autoComplete="name"
            required
            className={inputClass}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="phone"
            label="رقم الواتساب"
            hint="نتواصل معك عليه ونرسل منه بيانات الدخول عند القبول."
            error={err('phone')}
          >
            <input
              {...fieldProps('phone', err('phone'))}
              type="tel"
              inputMode="tel"
              dir="ltr"
              autoComplete="tel"
              required
              placeholder="01012345678"
              className={`${inputClass} text-start`}
            />
          </Field>
          <Field id="email" label="البريد الإلكتروني" error={err('email')}>
            <input
              {...fieldProps('email', err('email'))}
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              className={`${inputClass} text-start`}
            />
          </Field>
          <Field id="city" label="المدينة" error={err('city')}>
            <input {...fieldProps('city', err('city'))} required className={inputClass} />
          </Field>
          <Field
            id="birthDate"
            label="تاريخ الميلاد"
            hint="لا يقل العمر عن 21 سنة."
            error={err('birthDate')}
          >
            <input
              {...fieldProps('birthDate', err('birthDate'))}
              type="date"
              required
              className={inputClass}
            />
          </Field>
          <Field id="gender" label="الجنس" optional error={err('gender')}>
            <select {...fieldProps('gender', err('gender'))} defaultValue="" className={inputClass}>
              <option value="">لا أفضّل التحديد</option>
              <option value="female">أنثى</option>
              <option value="male">ذكر</option>
            </select>
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-lg font-extrabold">المؤهل العلمي</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="degree" label="أعلى مؤهل" error={err('degree')}>
            <select
              {...fieldProps('degree', err('degree'))}
              defaultValue=""
              required
              className={inputClass}
            >
              <option value="" disabled>
                اختر
              </option>
              {DEGREES.map((d) => (
                <option key={d} value={d}>
                  {DEGREE_LABELS[d]}
                </option>
              ))}
            </select>
          </Field>
          <Field id="major" label="التخصص" error={err('major')}>
            <input {...fieldProps('major', err('major'))} required className={inputClass} />
          </Field>
          <Field id="university" label="الجامعة" error={err('university')}>
            <input
              {...fieldProps('university', err('university'))}
              required
              className={inputClass}
            />
          </Field>
          <Field id="graduationYear" label="سنة التخرج" error={err('graduationYear')}>
            <input
              {...fieldProps('graduationYear', err('graduationYear'))}
              type="number"
              inputMode="numeric"
              dir="ltr"
              required
              className={`${inputClass} text-start`}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-lg font-extrabold">الخبرة</legend>
        <Field
          id="hasExperience"
          label="هل لديك خبرة في التعامل مع الأطفال؟"
          error={err('hasExperience')}
        >
          <select
            {...fieldProps('hasExperience', err('hasExperience'))}
            value={hasExperience}
            onChange={(e) => setHasExperience(e.target.value as 'yes' | 'no' | '')}
            required
            className={inputClass}
          >
            <option value="" disabled>
              اختر
            </option>
            <option value="yes">نعم</option>
            <option value="no">لا</option>
          </select>
        </Field>
        {hasExperience === 'yes' ? (
          <>
            <Field id="experienceYears" label="سنوات الخبرة" error={err('experienceYears')}>
              <input
                {...fieldProps('experienceYears', err('experienceYears'))}
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                dir="ltr"
                className={`${inputClass} text-start`}
              />
            </Field>
            <Field
              id="experienceDescription"
              label="وصف مختصر لخبرتك"
              optional
              error={err('experienceDescription')}
            >
              <textarea
                {...fieldProps('experienceDescription', err('experienceDescription'))}
                rows={4}
                maxLength={1500}
                className={inputClass}
              />
            </Field>
            <CheckGroup
              name="experienceAgeBands"
              legend="الفئات العمرية التي عملت معها"
              options={bandOptions}
              error={err('experienceAgeBands')}
              optional
            />
          </>
        ) : null}
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="mb-1 text-lg font-extrabold">التخصص في رائد</legend>
        <CheckGroup
          name="domains"
          legend="المجالات التي تودّ التدريب فيها"
          options={domainOptions}
          error={err('domains')}
        />
        <CheckGroup
          name="preferredAgeBands"
          legend="الفئات العمرية المفضّلة"
          options={bandOptions}
          error={err('preferredAgeBands')}
        />
        <CheckGroup
          name="techSkills"
          legend="الجاهزية التقنية"
          options={techOptions}
          error={err('techSkills')}
          optional
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="mb-1 text-lg font-extrabold">الإقرار</legend>
        <Field id="signatureName" label="اكتب اسمك توقيعًا" error={err('signatureName')}>
          <input
            {...fieldProps('signatureName', err('signatureName'))}
            required
            className={inputClass}
          />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-relaxed">
          <input
            type="checkbox"
            name="confirmed"
            id="confirmed"
            aria-invalid={err('confirmed') ? true : undefined}
            className="mt-1 h-5 w-5 shrink-0 accent-raed-orange"
          />
          <span>
            أقرّ بصحة البيانات أعلاه، وأوافق على معالجتها لأغراض مراجعة طلبي وفق{' '}
            <a
              href="/privacy"
              target="_blank"
              className="font-bold text-raed-orange-deep underline"
            >
              سياسة الخصوصية
            </a>{' '}
            والتزم بقواعد{' '}
            <a
              href="/child-protection"
              target="_blank"
              className="font-bold text-raed-orange-deep underline"
            >
              حماية الطفل
            </a>
            .
          </span>
        </label>
        {err('confirmed') ? (
          <p role="alert" className="text-sm text-red-600">
            {err('confirmed')}
          </p>
        ) : null}
      </fieldset>

      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={`${primaryButton} w-full py-3 text-base`}>
        {pending ? 'جارٍ الإرسال…' : 'إرسال الطلب'}
      </button>
    </form>
  );
}
