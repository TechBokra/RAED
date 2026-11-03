'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { PAYMENT_SETTING_KEYS, paymentSettingsSchema } from '@/lib/enrollment/schemas';
import { formString } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const decisionSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(500, 'الملاحظة طويلة جدًا').optional(),
});

/** تأكيد الدفع أو رفضه. الدالة في القاعدة تتحقق من الصلاحية والحالة وتُشعر ولي الأمر. */
export async function decidePaymentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canConfirmPayments');
  const parsed = decisionSchema.safeParse({
    enrollmentId: formString(formData, 'enrollmentId'),
    decision: formString(formData, 'decision'),
    note: formString(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لولي الأمر.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('admin_decide_payment', {
    p_enrollment: parsed.data.enrollmentId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('decidePayment failed', { code: error.code });
    return fail(dbUserMessage(error));
  }

  revalidatePath('/admin/enrollments');
  revalidatePath('/admin');
  return ok({
    message: approve ? 'تم تأكيد الدفع وتفعيل الاشتراك.' : 'تم رفض الإيصال وإبلاغ ولي الأمر.',
  });
}

/** بيانات التحويل التي تُعرض لأولياء الأمور. قيم تجارية تُدار من هنا لا من الكود. */
export async function updatePaymentSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = paymentSettingsSchema.safeParse({
    instapay: formString(formData, 'instapay'),
    vodafoneCash: formString(formData, 'vodafoneCash'),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return fail(issue?.message ?? 'بيانات غير صحيحة', String(issue?.path[0] ?? ''));
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const rows = [
    { key: PAYMENT_SETTING_KEYS.instapay, value: parsed.data.instapay ?? '' },
    { key: PAYMENT_SETTING_KEYS.vodafoneCash, value: parsed.data.vodafoneCash ?? '' },
  ].map((r) => ({
    ...r,
    is_public: true,
    updated_by: profile.id,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase.from('site_settings').upsert(rows, { onConflict: 'key' });
  if (error) {
    console.error('updatePaymentSettings failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }

  revalidatePath('/admin/settings');
  return ok({ message: 'حُفظت بيانات التحويل.' });
}
