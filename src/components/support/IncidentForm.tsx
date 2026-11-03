'use client';

import { useActionState, useState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';
import {
  ALWAYS_URGENT,
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_LABELS,
} from '@/lib/session-support/schemas';

type Props = { action: FormAction; sessionId: string };

export function IncidentForm({ action, sessionId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [category, setCategory] = useState('');
  const err = (name: string) => fieldErrorOf(state, name);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <input type="hidden" name="sessionId" value={sessionId} />
      <Field id="category" label="نوع البلاغ" error={err('category')}>
        <select
          {...fieldProps('category', err('category'))}
          required
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={inputClass}
        >
          <option value="">اختر…</option>
          {INCIDENT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {INCIDENT_CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </Field>

      {ALWAYS_URGENT.has(category) ? (
        <p role="status" className="rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
          هذا النوع يُعامل بصفة عاجلة دائمًا ويصل إلى الإدارة فورًا.
        </p>
      ) : (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="severity" value="urgent" />
          <span>بلاغ عاجل يحتاج متابعة فورية</span>
        </label>
      )}

      <Field
        id="description"
        label="ماذا حدث؟"
        hint="اكتب الوقائع كما حدثت دون استنتاجات. البلاغ سري ولا يراه غير فريق الإدارة المختص."
        error={err('description')}
      >
        <textarea
          {...fieldProps('description', err('description'))}
          rows={5}
          maxLength={4000}
          required
          className={inputClass}
        />
      </Field>

      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'جارٍ الإرسال…' : 'أرسل البلاغ'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}
