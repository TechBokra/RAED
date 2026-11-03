'use client';

import { useActionState, useState } from 'react';
import type { SupportFormState } from '@/actions/session-support';
import {
  ALWAYS_URGENT,
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_LABELS,
} from '@/lib/support/schemas';
import { FormStatus, inputClass, primaryButton } from './FormStatus';

type Props = {
  action: (prev: SupportFormState, formData: FormData) => Promise<SupportFormState>;
  sessionId: string;
};

export function IncidentForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [category, setCategory] = useState('');
  const fieldError = (name: string) =>
    state && !state.success && state.field === name ? state.error : null;
  const alwaysUrgent = ALWAYS_URGENT.has(category);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <div>
        <label htmlFor="category" className="mb-1 block text-sm font-semibold">
          نوع البلاغ
        </label>
        <select
          id="category"
          name="category"
          required
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-invalid={Boolean(fieldError('category'))}
          className={inputClass}
        >
          <option value="">اختر…</option>
          {INCIDENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {INCIDENT_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        {fieldError('category') ? (
          <p className="mt-1 text-sm text-red-600">{fieldError('category')}</p>
        ) : null}
      </div>

      {alwaysUrgent ? (
        <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
          هذا النوع يُعامل بصفة عاجلة دائمًا ويصل إلى الإدارة فورًا.
        </p>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="severity" value="urgent" />
          <span>بلاغ عاجل يحتاج متابعة فورية</span>
        </label>
      )}

      <div>
        <label htmlFor="description" className="mb-1 block text-sm font-semibold">
          ماذا حدث؟
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          maxLength={4000}
          required
          aria-invalid={Boolean(fieldError('description'))}
          className={inputClass}
        />
        {fieldError('description') ? (
          <p className="mt-1 text-sm text-red-600">{fieldError('description')}</p>
        ) : null}
        <p className="mt-1 text-xs text-raed-green/60">
          اكتب الوقائع كما حدثت دون استنتاجات. البلاغ سري ولا يراه غير فريق الإدارة المختص.
        </p>
      </div>

      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل البلاغ'}
      </button>
      <FormStatus state={state} />
    </form>
  );
}
