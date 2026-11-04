'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  offeringId: string;
  kids: { id: string; fullName: string }[];
};

/** تسجيل اهتمام ولي الأمر بعرض: لا دفع ولا حجز، والإدارة تتواصل معه. */
export function OfferingInterestForm({ action, offeringId, kids }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state && !state.success ? state : null;
  const fieldError = (f: string) => (err?.field === f ? err.error : null);

  if (state?.success) return <FormMessage state={state} />;

  return (
    <form action={formAction} className="space-y-3" noValidate>
      <input type="hidden" name="offeringId" value={offeringId} />
      {kids.length > 0 ? (
        <Field
          id={`child-${offeringId}`}
          label="لأي من أبنائك؟"
          optional
          error={fieldError('childId')}
        >
          <select
            {...fieldProps(`child-${offeringId}`, fieldError('childId'))}
            name="childId"
            defaultValue=""
            className={inputClass}
          >
            <option value="">بدون تحديد</option>
            {kids.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field id={`note-${offeringId}`} label="ملاحظة" optional error={fieldError('note')}>
        <textarea
          {...fieldProps(`note-${offeringId}`, fieldError('note'))}
          name="note"
          rows={2}
          maxLength={500}
          className={inputClass}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'أرغب في هذه الورشة'}
      </button>
    </form>
  );
}
