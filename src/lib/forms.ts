import type { z } from 'zod';

import { fail, ok, type Result } from './result';

/** قراءة حقول FormData بأمان النوع (القيمة قد تكون ملفًا أو غائبة). */

/** نص الحقل كما هو، أو '' إن غاب أو لم يكن نصًا. */
export function formString(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** نص الحقل، أو undefined إن غاب أو كان فارغًا/مسافات (للحقول الاختيارية). */
export function formOptional(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** كل قيم الحقل المتكرر (مربعات اختيار متعددة) نصوصًا، وتتجاهل الملفات. */
/** ملف مرفوع من النموذج (File)، أو null إن غاب أو كان فارغًا. */
export function formFile(formData: FormData, key: string): File | null {
  const v = formData.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

export function formStrings(formData: FormData, key: string): string[] {
  return formData.getAll(key).filter((v): v is string => typeof v === 'string');
}

/** أول خطأ تحقق: رسالته العربية واسم الحقل ليظهر عند خانته. */
export function firstIssue(error: z.ZodError): { message: string; field: string } {
  const issue = error.issues[0];
  return { message: issue?.message ?? 'بيانات غير صحيحة', field: String(issue?.path[0] ?? '') };
}

/**
 * يتحقق من مُدخلات الإجراء: نتيجة نجاح بالبيانات، أو فشل جاهز للإرجاع كما هو
 * (`if (!parsed.success) return parsed;`) برسالة عربية واسم الحقل.
 */
export function parseInput<S extends z.ZodType>(schema: S, raw: unknown): Result<z.output<S>> {
  const parsed = schema.safeParse(raw);
  if (parsed.success) return ok(parsed.data);
  const { message, field } = firstIssue(parsed.error);
  return fail(message, field);
}
