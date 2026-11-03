'use client';

import { useActionState } from 'react';
import type { SupportFormState } from '@/actions/session-support';
import { FormStatus, inputClass, primaryButton } from './FormStatus';

type Props = {
  action: (prev: SupportFormState, formData: FormData) => Promise<SupportFormState>;
  sessionId: string;
};

export function ChangeRequestForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const fieldError = (name: string) =>
    state && !state.success && state.field === name ? state.error : null;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <div>
        <label htmlFor="proposedLocal" className="mb-1 block text-sm font-semibold">
          الموعد المقترح (بتوقيت القاهرة)
        </label>
        <input
          id="proposedLocal"
          name="proposedLocal"
          type="datetime-local"
          required
          aria-invalid={Boolean(fieldError('proposedLocal'))}
          className={inputClass}
        />
        {fieldError('proposedLocal') ? (
          <p className="mt-1 text-sm text-red-600">{fieldError('proposedLocal')}</p>
        ) : null}
      </div>
      <div>
        <label htmlFor="reason" className="mb-1 block text-sm font-semibold">
          سبب التغيير
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          maxLength={1000}
          required
          aria-invalid={Boolean(fieldError('reason'))}
          className={inputClass}
        />
        {fieldError('reason') ? (
          <p className="mt-1 text-sm text-red-600">{fieldError('reason')}</p>
        ) : null}
      </div>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل طلب التغيير'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
