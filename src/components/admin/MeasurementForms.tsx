'use client';

import { useActionState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage, InlineMessage } from '@/components/ui/FormMessage';
import {
  compactInputClass,
  inputClass,
  primaryButton,
  smallPrimaryButton,
  smallSecondaryButton,
} from '@/components/ui/styles';
import { DOMAIN_LABELS } from '@/lib/labels';
import {
  type MeasurementBand,
  type MeasurementDomain,
  type MeasurementForm,
  type MeasurementSource,
} from '@/lib/measurement/schemas';
import type { FormAction } from '@/lib/result';

type Group = {
  domain: MeasurementDomain;
  ageBand: MeasurementBand;
  source: MeasurementSource;
  form: MeasurementForm;
};

/** حقول المجموعة المخفية المشتركة بين نماذج الإضافة والاعتماد. */
function GroupFields({ group }: { group: Group }) {
  return (
    <>
      <input type="hidden" name="domain" value={group.domain} />
      <input type="hidden" name="ageBand" value={group.ageBand} />
      <input type="hidden" name="source" value={group.source} />
      <input type="hidden" name="form" value={group.form} />
    </>
  );
}

/** إضافة بنود جماعية: بند في كل سطر، و«(ع)» في أول السطر لبند عكسي. تُضاف مسودات. */
export function AddItemsForm({ action, group }: { action: FormAction; group: Group }) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = fieldErrorOf(state, 'text');
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <GroupFields group={group} />
      <Field
        id="text"
        label="بنود جديدة (بند في كل سطر)"
        hint="ابدأ السطر بـ «(ع)» إن كان البند عكسيًا (الإجابة «دائمًا» عليه تعني تمكنًا أقل). من 3 إلى 300 حرف للبند."
        error={err}
      >
        <textarea {...fieldProps('text', err)} rows={6} className={inputClass} />
      </Field>
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'لحظة…' : 'أضف كمسودات'}
      </button>
      <FormMessage state={state} />
    </form>
  );
}

/** تعديل بند مسودة (نصه واتجاهه). البند المعتمد لا يُعرض له هذا النموذج. */
export function EditItemForm({
  action,
  itemId,
  body,
  reverse,
}: {
  action: FormAction;
  itemId: string;
  body: string;
  reverse: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="itemId" value={itemId} />
      <input
        name="body"
        defaultValue={body}
        aria-label="نص البند"
        maxLength={300}
        className={`${compactInputClass} min-w-48 flex-1`}
      />
      <label className="flex items-center gap-1 text-xs">
        <input type="checkbox" name="reverse" value="true" defaultChecked={reverse} />
        عكسي
      </label>
      <button type="submit" disabled={pending} className={smallSecondaryButton}>
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}

/** عتبتا المستويات لمحور وفئة. */
export function ThresholdForm({
  action,
  domain,
  ageBand,
  low,
  high,
}: {
  action: FormAction;
  domain: MeasurementDomain;
  ageBand: MeasurementBand;
  low: number | null;
  high: number | null;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const base = `thr-${domain}-${ageBand}`;
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="domain" value={domain} />
      <input type="hidden" name="ageBand" value={ageBand} />
      <span className="w-20 text-sm font-semibold">{DOMAIN_LABELS[domain]}</span>
      <div>
        <label htmlFor={`${base}-low`} className="mb-1 block text-xs">
          «في البداية» تحت
        </label>
        <input
          id={`${base}-low`}
          name="low"
          type="number"
          step="any"
          min={0}
          max={100}
          defaultValue={low ?? ''}
          className={`${compactInputClass} w-24 text-start`}
        />
      </div>
      <div>
        <label htmlFor={`${base}-high`} className="mb-1 block text-xs">
          «متمكّن» من
        </label>
        <input
          id={`${base}-high`}
          name="high"
          type="number"
          step="any"
          min={0}
          max={100}
          defaultValue={high ?? ''}
          className={`${compactInputClass} w-24 text-start`}
        />
      </div>
      <button type="submit" disabled={pending} className={smallPrimaryButton}>
        {pending ? 'لحظة…' : 'حفظ'}
      </button>
      <InlineMessage state={state} />
    </form>
  );
}
