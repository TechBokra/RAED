import type { ActionState } from '@/lib/result';

/**
 * رسالة نتيجة نموذج بحجم عادي: نجاح بدور status، وخطأ عام (بلا حقل) بدور alert.
 * أخطاء الحقول تُعرض عند حقولها بـ<FieldError>، فلا تتكرر هنا.
 */
export function FormMessage<T extends { message: string }>({
  state,
  showFieldErrors = false,
}: {
  state: ActionState<T>;
  /** يعرض أيضًا الأخطاء المرتبطة بحقل (للنماذج التي لا تعرض خطأ كل حقل عنده). */
  showFieldErrors?: boolean;
}) {
  if (!state) return null;
  if (state.success) {
    return (
      <p role="status" className="rounded-xl bg-raed-sand px-4 py-3 text-sm text-raed-green">
        {state.data.message}
      </p>
    );
  }
  if (state.field && !showFieldErrors) return null;
  return (
    <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
      {state.error}
    </p>
  );
}

/** نسخة نصية صغيرة لنماذج الإدارة داخل القوائم: تعرض كل الأخطاء والنجاح. */
export function InlineMessage<T extends { message: string }>({
  state,
  size = 'xs',
}: {
  state: ActionState<T>;
  size?: 'xs' | 'sm';
}) {
  if (!state) return null;
  const text = size === 'xs' ? 'text-xs' : 'text-sm';
  return state.success ? (
    <p role="status" className={`${text} text-raed-green-muted`}>
      {state.data.message}
    </p>
  ) : (
    <p role="alert" className={`${text} text-red-600`}>
      {state.error}
    </p>
  );
}

/** خطأ حقل واحد، يُربط بالحقل عبر aria-describedby="{id}-error". */
export function FieldError({ id, error }: { id: string; error: string | null | undefined }) {
  return error ? (
    <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
      {error}
    </p>
  ) : null;
}

/** خطأ الحقل المرتبط باسمه من حالة النموذج، أو null. */
export function fieldErrorOf<T>(state: ActionState<T>, field: string): string | null {
  return state && !state.success && state.field === field ? state.error : null;
}
