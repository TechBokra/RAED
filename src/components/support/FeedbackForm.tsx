'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FieldError, fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = { action: FormAction; sessionId: string };

const SCALE = [1, 2, 3, 4, 5] as const;

function Scale({
  name,
  legend,
  low,
  high,
  error,
}: {
  name: string;
  legend: string;
  low: string;
  high: string;
  error: string | null;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap items-center gap-4">
        <span className="text-xs text-raed-green/70">{low}</span>
        {SCALE.map((n) => (
          <label key={n} className="flex items-center gap-1.5 text-sm">
            <input type="radio" name={name} value={n} required />
            <span className="tabular-nums">{n}</span>
          </label>
        ))}
        <span className="text-xs text-raed-green/70">{high}</span>
      </div>
      <FieldError id={name} error={error} />
    </fieldset>
  );
}

export function FeedbackForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Scale
        name="understanding"
        legend="كم فهم طفلك من الجلسة؟"
        low="قليلًا"
        high="كثيرًا"
        error={err('understanding')}
      />
      <Scale
        name="comfort"
        legend="كم كان مرتاحًا أثناء الجلسة؟"
        low="غير مرتاح"
        high="مرتاح جدًا"
        error={err('comfort')}
      />
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-semibold">هل يرغب طفلك في متابعة الجلسات؟</legend>
        <div className="flex gap-6">
          <label className="flex items-center gap-1.5 text-sm">
            <input type="radio" name="wantsToContinue" value="yes" required />
            نعم
          </label>
          <label className="flex items-center gap-1.5 text-sm">
            <input type="radio" name="wantsToContinue" value="no" />
            لا
          </label>
        </div>
        <FieldError id="wantsToContinue" error={err('wantsToContinue')} />
      </fieldset>
      <Field id="comment" label="ملاحظة" optional error={err('comment')}>
        <textarea
          {...fieldProps('comment', err('comment'))}
          rows={3}
          maxLength={1000}
          className={inputClass}
        />
      </Field>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل التقييم'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
