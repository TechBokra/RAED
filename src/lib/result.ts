/**
 * نمط النتيجة الموحّد للعمليات (docs/engineering-standards.md §4).
 *
 * العمليات **ترجع** النتيجة ولا ترمي: Next يمسح نص الخطأ المرمي في الإنتاج،
 * فيرى المستخدم رسالة إنجليزية عامة بلا معنى. `error` رسالة عربية للمستخدم،
 * و`field` يربطها بخانة النموذج.
 */
export type Result<T> =
  { success: true; data: T } | { success: false; error: string; field?: string };

export function ok<T>(data: T): Result<T> {
  return { success: true, data };
}

export function fail(error: string, field?: string): Result<never> {
  return field === undefined ? { success: false, error } : { success: false, error, field };
}

/** رسالة عامة للأخطاء غير المتوقعة. التفاصيل تُسجَّل على الخادم ولا تُعرض. */
export const UNEXPECTED_ERROR = 'حدث خطأ غير متوقع. حاول مرة أخرى.';
