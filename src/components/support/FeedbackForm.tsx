'use client';

import { useActionState } from 'react';
import type { SupportFormState } from '@/actions/session-support';
import { FormStatus, inputClass, primaryButton } from './FormStatus';

type Props = {
  action: (prev: SupportFormState, formData: FormData) => Promise<SupportFormState>;
  sessionId: string;
};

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
        <span className="text-xs text-raed-green/60">{low}</span>
        {SCALE.map((n) => (
          <label key={n} className="flex items-center gap-1.5 text-sm">
            <input type="radio" name={name} value={n} required />
            <span className="tabular-nums">{n}</span>
          </label>
        ))}
        <span className="text-xs text-raed-green/60">{high}</span>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </fieldset>
  );
}

export function FeedbackForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const fieldError = (name: string) =>
    state && !state.success && state.field === name ? state.error : null;

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Scale
        name="understanding"
        legend="كم فهم طفلك من الجلسة؟"
        low="قليلًا"
        high="كثيرًا"
        error={fieldError('understanding')}
      />
      <Scale
        name="comfort"
        legend="كم كان مرتاحًا أثناء الجلسة؟"
        low="غير مرتاح"
        high="مرتاح جدًا"
        error={fieldError('comfort')}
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
        {fieldError('wantsToContinue') ? (
          <p className="text-sm text-red-600">{fieldError('wantsToContinue')}</p>
        ) : null}
      </fieldset>
      <div>
        <label htmlFor="comment" className="mb-1 block text-sm font-semibold">
          ملاحظة (اختياري)
        </label>
        <textarea id="comment" name="comment" rows={3} maxLength={1000} className={inputClass} />
      </div>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل التقييم'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
