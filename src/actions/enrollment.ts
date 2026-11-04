'use server';

import { randomUUID } from 'node:crypto';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { isFeatureEnabled } from '@/data/feature-flags';
import { hasCurrentConsents } from '@/data/guardian-consents';
import { firstIssue } from '@/lib/auth/schemas';
import { requireGuardianAccount } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import {
  checkReceiptFile,
  createEnrollmentSchema,
  receiptMethodSchema,
} from '@/lib/enrollment/schemas';
import { formString } from '@/lib/forms';
import { CURRENT_CONSENT_VERSION } from '@/lib/legal/consent';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

/** إنشاء اشتراك. المبلغ والحالة تفرضهما القاعدة؛ لا نرسل أيًّا منهما. */
export async function createEnrollmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  if (!(await isFeatureEnabled('enrollment.open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['enrollment.open']);
  }
  const parsed = createEnrollmentSchema.safeParse({
    childId: formString(formData, 'childId'),
    planId: formString(formData, 'planId'),
    day: formString(formData, 'day'),
    time: formString(formData, 'time'),
    discountCode: formString(formData, 'discountCode').trim() || undefined,
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  // الموافقات: مرة لكل نسخة من النصوص. إن تعذّر التحقق نطلبها (لا نفترض الموافقة).
  if ((await hasCurrentConsents()) !== true) {
    if (formString(formData, 'consent') !== 'on') {
      return fail('يلزم الموافقة على الشروط والسياسات للمتابعة.', 'consent');
    }
    const { error: consentError } = await supabase.rpc('record_guardian_consents', {
      p_version: CURRENT_CONSENT_VERSION,
    });
    if (consentError) {
      console.error('recordConsents failed', { code: consentError.code });
      return fail(dbUserMessage(consentError));
    }
  }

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
    const message = dbUserMessage(error);
    return fail(message, message.includes('كود الخصم') ? 'discountCode' : undefined);
  }

  revalidatePath('/account');
  redirect(`/account/enrollments/${data.id}`);
}

/** رفع إيصال الدفع: الملف في مجلد الولي (سياسة التخزين تفرض ذلك) ثم تسليمه عبر دالة القاعدة. */
export async function submitReceiptAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireGuardianAccount();
  const parsed = receiptMethodSchema.safeParse({
    enrollmentId: formString(formData, 'enrollmentId'),
    method: formString(formData, 'method'),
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
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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
    return fail(dbUserMessage(error));
  }

  revalidatePath(`/account/enrollments/${parsed.data.enrollmentId}`);
  revalidatePath('/account');
  return ok({ message: 'وصلنا الإيصال. سنراجعه ونؤكد اشتراكك قريبًا.' });
}
