import type { ReactNode } from 'react';

import { FieldError } from './FormMessage';

/** خصائص الحقل المشتركة: المعرّف والاسم وربط الخطأ للقارئات الشاشية. */
export function fieldProps(id: string, error: string | null | undefined) {
  return {
    id,
    name: id,
    'aria-invalid': error ? (true as const) : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}

/**
 * حقل نموذج: تسمية، ثم الحقل نفسه (children)، ثم تلميح وخطأ.
 * الحقل يستعمل `fieldProps(id, error)` و`inputClass` من ui/styles ليبقى الربط الإتاحي صحيحًا.
 */
export function Field({
  id,
  label,
  hint,
  error,
  optional = false,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
        {label}
        {optional ? <span className="font-normal text-raed-green/70"> (اختياري)</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1.5 text-xs text-raed-green/70">{hint}</p> : null}
      <FieldError id={id} error={error} />
    </div>
  );
}
