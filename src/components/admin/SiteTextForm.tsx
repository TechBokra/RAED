'use client';

import { useActionState, useRef, useState } from 'react';

import { Field, fieldProps } from '@/components/ui/Field';
import { fieldErrorOf, FormMessage } from '@/components/ui/FormMessage';
import { inputClass, primaryButton } from '@/components/ui/styles';
import type { AdminPayload, FormAction } from '@/lib/result';

type Props = {
  action: FormAction<AdminPayload>;
  slotKey: string;
  label: string;
  defaultText: string;
  initialValue: string;
  initialActive: boolean;
  multiline: boolean;
  max: number;
  tokens: readonly string[];
  legal: boolean;
};

/** تحرير موضع نص واحد: النص الافتراضي للمقارنة، حقل التعديل بعدّاد، وخانة النشر. */
export function SiteTextForm({
  action,
  slotKey,
  label,
  defaultText,
  initialValue,
  initialActive,
  multiline,
  max,
  tokens,
  legal,
}: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [value, setValue] = useState(initialValue);
  const err = fieldErrorOf(state, 'value');
  const id = `t-${slotKey}`;
  const ref = useRef<HTMLTextAreaElement | HTMLInputElement>(null);
  const dirty = value !== initialValue;

  return (
    <form action={formAction} className="space-y-2" noValidate>
      <input type="hidden" name="key" value={slotKey} />
      <Field id={id} label={label} error={err}>
        {multiline ? (
          <textarea
            {...fieldProps(id, err)}
            ref={ref as React.RefObject<HTMLTextAreaElement>}
            name="value"
            rows={Math.min(14, Math.max(4, value.split('\n').length + 1))}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={inputClass}
          />
        ) : (
          <textarea
            {...fieldProps(id, err)}
            ref={ref as React.RefObject<HTMLTextAreaElement>}
            name="value"
            rows={value.length > 90 ? 3 : 2}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\n/g, ' '))}
            className={inputClass}
          />
        )}
      </Field>
      <p
        className={`text-xs ${value.length > max ? 'font-bold text-red-700' : 'text-raed-green/70'}`}
      >
        {value.length} / {max} حرفًا
        {tokens.length > 0 ? (
          <>
            {' '}
            · رموز تُملأ آليًا (لا تغيّرها):{' '}
            {tokens.slice(0, 6).map((t) => (
              <code
                key={t}
                dir="ltr"
                className="mx-0.5 rounded bg-raed-sand/60 px-1"
              >{`{{${t}}}`}</code>
            ))}
            {tokens.length > 6 ? '…' : ''}
          </>
        ) : null}
      </p>
      {legal ? (
        <p className="rounded-lg bg-raed-orange/10 px-3 py-2 text-xs text-raed-orange-deep">
          نص قانوني: راجعه قانونيًا قبل النشر. النشر يغيّر ما تراه الأسر فورًا.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <label className="inline-flex items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            name="active"
            defaultChecked={initialActive}
            className="h-4 w-4 accent-raed-green"
          />
          منشور في الموقع
        </label>
        <button type="submit" disabled={pending} className={primaryButton}>
          {pending ? 'لحظة…' : dirty ? 'حفظ التعديل' : 'حفظ'}
        </button>
        {value !== defaultText ? (
          <button
            type="button"
            onClick={() => setValue(defaultText)}
            className="text-sm font-semibold text-raed-orange-deep underline-offset-2 hover:underline"
          >
            إعادة النص الافتراضي في الحقل
          </button>
        ) : null}
      </div>
      <FormMessage state={state} />
    </form>
  );
}
