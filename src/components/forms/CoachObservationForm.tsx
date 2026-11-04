'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import { COACH_ITEMS, COACH_SCALE, INTAKE_DOMAINS } from '@/lib/intake/questionnaire';
import { DOMAIN_LABELS } from '@/lib/labels';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  introId: string;
  initial: {
    ratings: Record<string, number>;
    summary: string;
    suggestedDomain: string | null;
  } | null;
};

/** قائمة ملاحظة المدرب الأولية: 8 بنود بمقياس من 4 درجات + ملخص + محور بداية مقترح. */
export function CoachObservationForm({ action, introId, initial }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const fieldError = (f: string) => (err?.field === f ? err.error : null);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="introId" value={introId} />
      {COACH_ITEMS.map((item) => (
        <div key={item.id} className="rounded-xl bg-raed-cream p-3">
          <p className="text-sm font-semibold">{item.text}</p>
          <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={item.text}>
            {COACH_SCALE.map((s) => (
              <label
                key={s.value}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm has-checked:border-raed-orange has-checked:bg-raed-orange/10"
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

      <Field id="summary" label="ملخص ملاحظاتك" error={fieldError('summary')}>
        <textarea
          {...fieldProps('summary', fieldError('summary'))}
          rows={4}
          maxLength={3000}
          defaultValue={initial?.summary ?? ''}
          className={inputClass}
        />
      </Field>

      <Field id="domain" label="المحور المقترح للبداية" optional error={fieldError('domain')}>
        <select
          {...fieldProps('domain', fieldError('domain'))}
          defaultValue={initial?.suggestedDomain ?? ''}
          className={inputClass}
        >
          <option value="">بدون اقتراح</option>
          {INTAKE_DOMAINS.map((d) => (
            <option key={d} value={d}>
              {DOMAIN_LABELS[d]}
            </option>
          ))}
        </select>
      </Field>

      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : initial ? 'تحديث الملاحظات' : 'حفظ الملاحظات'}
      </button>
    </form>
  );
}
