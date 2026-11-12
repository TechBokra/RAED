'use client';

import { useActionState } from 'react';

import { FormMessage } from '@/components/ui/FormMessage';
import { primaryButton } from '@/components/ui/styles';
import type { FormItem } from '@/data/student/measurement';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  ANSWER_CHOICES,
  type MeasurementDomain,
  type MeasurementPoint,
  type MeasurementSource,
} from '@/lib/measurement/schemas';
import type { FormAction } from '@/lib/result';

/** نموذج مقياس واحد (نقطة + مصدر): بنود مجمّعة بالمحور، وإجابة 1–4 لكل بند. إعادة الإرسال تعدّل ما سبق. */
export function MeasurementForm({
  action,
  enrollmentId,
  point,
  source,
  items,
}: {
  action: FormAction;
  enrollmentId: string;
  point: MeasurementPoint;
  source: MeasurementSource;
  items: FormItem[];
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const domains = [...new Set(items.map((i) => i.domain))];
  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />
      <input type="hidden" name="point" value={point} />
      <input type="hidden" name="source" value={source} />
      {domains.map((d: MeasurementDomain) => (
        <section key={d} aria-label={DOMAIN_LABELS[d]} className="space-y-3">
          <h3 className="font-bold text-raed-green">{DOMAIN_LABELS[d]}</h3>
          {items
            .filter((i) => i.domain === d)
            .map((i) => (
              <fieldset
                key={i.itemId}
                className="rounded-xl border border-raed-green/10 bg-white p-4"
              >
                <legend className="px-1 text-sm font-semibold">{i.body}</legend>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                  {ANSWER_CHOICES.map((c) => (
                    <label key={c.value} className="flex items-center gap-1.5 text-sm">
                      <input
                        type="radio"
                        name={`a:${i.itemId}`}
                        value={c.value}
                        required
                        defaultChecked={i.answer === c.value}
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
        </section>
      ))}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'احفظ إجاباتي'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
