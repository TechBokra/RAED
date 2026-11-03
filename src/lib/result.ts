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

/** رسالة موحّدة حين لا يُهيَّأ Supabase (متغيرات البيئة ناقصة). */
export const SERVICE_UNAVAILABLE = 'الخدمة غير مهيأة بعد. حاول لاحقًا.';

/** حالة نموذج مرتبط بـuseActionState: لا شيء بعد، أو نتيجة العملية الأخيرة. */
export type ActionState<T = { message: string }> = Result<T> | null;

/** توقيع Server Action المستعمل مع useActionState في كل النماذج. */
export type FormAction<T = { message: string }> = (
  prev: ActionState<T>,
  formData: FormData,
) => Promise<ActionState<T>>;

/**
 * بيانات دخول مؤقتة تُعرض مرة واحدة بعد إنشاء حساب أو إعادة تعيين كلمة سره.
 * `recipient` و`loginUrl` اختياريان: يُبنى منهما زر «إرسال عبر واتساب» برسالة جاهزة (src/lib/whatsapp.ts).
 */
export type OneTimeCredentials = {
  identifier: string;
  password: string;
  /** صاحب الحساب الذي ستُرسل إليه الرسالة؛ phone فارغ = تختار الإدارة جهة الاتصال في واتساب. */
  recipient?: { name?: string; phone?: string | null; note?: string };
  loginUrl?: string;
};

/** نتيجة إجراء إداري: رسالة، ومعها بيانات دخول مؤقتة عند إنشاء حساب. */
export type AdminPayload = { message: string; credentials?: OneTimeCredentials };
