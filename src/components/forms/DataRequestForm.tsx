'use client';

import { useActionState, useState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import {
  DATA_REQUEST_KIND_LABELS,
  DATA_REQUEST_KINDS,
  type DataRequestKind,
} from '@/lib/privacy/schemas';
import type { FormAction } from '@/lib/result';

type Props = {
  action: FormAction;
  kids: { id: string; fullName: string }[];
};

/** طلب حذف/تصدير بيانات. اختيار الابن يظهر فقط عند «حذف بيانات أحد أبنائي». */
export function DataRequestForm({ action, kids }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [kind, setKind] = useState<DataRequestKind>('export_data');
  const err = state && !state.success ? state : null;
  const fieldError = (f: string) => (err?.field === f ? err.error : null);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <Field id="kind" label="نوع الطلب" error={fieldError('kind')}>
        <select
          {...fieldProps('kind', fieldError('kind'))}
          value={kind}
          onChange={(e) => setKind(e.target.value as DataRequestKind)}
          className={inputClass}
        >
          {DATA_REQUEST_KINDS.map((k) => (
            <option key={k} value={k}>
              {DATA_REQUEST_KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </Field>

      {kind === 'delete_child' ? (
        <Field id="childId" label="الابن" error={fieldError('childId')}>
          <select
            {...fieldProps('childId', fieldError('childId'))}
            defaultValue=""
            className={inputClass}
          >
            <option value="" disabled>
              اختر الابن
            </option>
            {kids.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      <Field id="note" label="ملاحظة" optional error={fieldError('note')}>
        <textarea
          {...fieldProps('note', fieldError('note'))}
          rows={3}
          maxLength={1000}
          className={inputClass}
        />
      </Field>

      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'إرسال الطلب'}
      </button>
    </form>
  );
}
