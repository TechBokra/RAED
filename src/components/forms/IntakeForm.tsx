'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { INTAKE_DOMAINS, PARENT_ITEMS, PARENT_SCALE } from '@/lib/intake/questionnaire';
import { DOMAIN_LABELS } from '@/lib/labels';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  childId: string;
  initial: {
    ratings: Record<string, number>;
    goals: string | null;
    concerns: string | null;
    strengths: string | null;
  } | null;
};

/** استبيان ولي الأمر: 20 بندًا بمقياس من 4 درجات + ثلاثة أسئلة مفتوحة. */
export function IntakeForm({ action, childId, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const fieldError = (f: string) => (err?.field === f ? err.error : null);

  return (
    <form action={formAction} className="space-y-8" noValidate>
      <input type="hidden" name="childId" value={childId} />

      {INTAKE_DOMAINS.map((d) => (
        <fieldset key={d} className="space-y-4">
          <legend className="mb-1 text-lg font-bold">المحور {DOMAIN_LABELS[d]}</legend>
          {PARENT_ITEMS.filter((i) => i.domain === d).map((item) => (
            <div key={item.id} className="rounded-xl bg-white p-4">
              <p className="text-sm font-semibold">{item.text}</p>
              <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label={item.text}>
                {PARENT_SCALE.map((s) => (
                  <label
                    key={s.value}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-raed-green/20 px-3 py-1.5 text-sm has-checked:border-raed-orange has-checked:bg-raed-orange/10"
                  >
                    <input
                      type="radio"
                      name={`r_${item.id}`}
                      value={s.value}
                      defaultChecked={initial?.ratings[item.id] === s.value}
                      required
                    />
                    {s.label}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      ))}

      <div className="space-y-4">
        <Field
          id="goals"
          label="ما الذي تتمنى أن يحققه ابنك مع رائد؟"
          optional
          error={fieldError('goals')}
        >
          <textarea
            {...fieldProps('goals', fieldError('goals'))}
            rows={3}
            maxLength={1500}
            defaultValue={initial?.goals ?? ''}
            className={inputClass}
          />
        </Field>
        <Field
          id="concerns"
          label="ما أكبر تحدٍّ تربوي تواجهه معه؟"
          optional
          error={fieldError('concerns')}
        >
          <textarea
            {...fieldProps('concerns', fieldError('concerns'))}
            rows={3}
            maxLength={1500}
            defaultValue={initial?.concerns ?? ''}
            className={inputClass}
          />
        </Field>
        <Field
          id="strengths"
          label="ما الذي يتميز به ابنك أو يحبه؟"
          optional
          error={fieldError('strengths')}
        >
          <textarea
            {...fieldProps('strengths', fieldError('strengths'))}
            rows={3}
            maxLength={1500}
            defaultValue={initial?.strengths ?? ''}
            className={inputClass}
          />
        </Field>
      </div>

      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : initial ? 'تحديث الاستبيان' : 'إرسال الاستبيان'}
      </button>
    </form>
  );
}
