'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import {
  checkReceiptFile,
  createEnrollmentSchema,
  receiptMethodSchema,
} from '@/lib/enrollment/schemas';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export type EnrollFormState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** رسائل مُشغِّلات القاعدة (23514) عربية ومقصودة للمستخدم؛ غيرها لا نعرضه. */
function dbMessage(error: { code?: string; message: string }): string {
  return error.code === '23514' ? error.message : UNEXPECTED_ERROR;
}

/** إنشاء اشتراك. المبلغ والحالة تفرضهما القاعدة؛ لا نرسل أيًّا منهما. */
export async function createEnrollmentAction(
  _prev: EnrollFormState,
  formData: FormData,
): Promise<EnrollFormState> {
  const profile = await requireRole(['guardian']);
  const parsed = createEnrollmentSchema.safeParse({
    childId: str(formData, 'childId'),
    planId: str(formData, 'planId'),
    day: str(formData, 'day'),
    time: str(formData, 'time'),
    discountCode: str(formData, 'discountCode').trim() || undefined,
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { data, error } = await supabase
    .from('enrollments')
    .insert({
      guardian_id: profile.id,
      child_id: parsed.data.childId,
      plan_id: parsed.data.planId,
      preferred_slot: { day: parsed.data.day, time: parsed.data.time },
      ...(parsed.data.discountCode ? { discount_code: parsed.data.discountCode } : {}),
    })
    .select('id')
    .single();

  if (error) {
    // 23505: لدى الطفل اشتراك مفتوح في هذه الخطة (فهرس فريد جزئي).
    if (error.code === '23505') return fail('لدى هذا الابن اشتراك مفتوح في هذه الخطة بالفعل.');
    console.error('createEnrollment failed', { code: error.code });
    const message = dbMessage(error);
    return fail(message, message.includes('كود الخصم') ? 'discountCode' : undefined);
  }

  revalidatePath('/account');
  redirect(`/account/enrollments/${data.id}`);
}

/** رفع إيصال الدفع: الملف في مجلد الولي (سياسة التخزين تفرض ذلك) ثم تسليمه عبر دالة القاعدة. */
export async function submitReceiptAction(
  _prev: EnrollFormState,
  formData: FormData,
): Promise<EnrollFormState> {
  const profile = await requireRole(['guardian']);
  const parsed = receiptMethodSchema.safeParse({
    enrollmentId: str(formData, 'enrollmentId'),
    method: str(formData, 'method'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const raw = formData.get('receipt');
  const file = raw instanceof File ? raw : null;
  const checked = checkReceiptFile(file);
  if (!checked.ok || !file)
    return fail(checked.ok ? 'اختر صورة الإيصال' : checked.error, 'receipt');

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const path = `${profile.id}/${parsed.data.enrollmentId}/${randomUUID()}.${checked.ok ? checked.ext : 'bin'}`;
  const upload = await supabase.storage
    .from('receipts')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (upload.error) {
    console.error('receipt upload failed');
    return fail('تعذّر رفع الملف. حاول مرة أخرى.');
  }

  const { error } = await supabase.rpc('submit_payment_receipt', {
    p_enrollment: parsed.data.enrollmentId,
    p_method: parsed.data.method,
    p_path: path,
  });
  if (error) {
    console.error('submitReceipt failed', { code: error.code });
    return fail(dbMessage(error));
  }

  revalidatePath(`/account/enrollments/${parsed.data.enrollmentId}`);
  revalidatePath('/account');
  return ok({ message: 'وصلنا الإيصال. سنراجعه ونؤكد اشتراكك قريبًا.' });
}
