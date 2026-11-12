'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { PAYMENT_SETTING_KEYS, paymentSettingsSchema } from '@/lib/enrollment/schemas';
import { formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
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
  const parsed = parseInput(decisionSchema, {
    enrollmentId: formString(formData, 'enrollmentId'),
    decision: formString(formData, 'decision'),
    note: formString(formData, 'note'),
  });
  if (!parsed.success) return parsed;

  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لولي الأمر.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('admin_decide_payment', {
    p_enrollment: parsed.data.enrollmentId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) return dbFail('decidePayment failed', error);

  revalidatePath('/admin/enrollments');
  revalidatePath('/admin');
  return ok({
    message: approve ? 'تم تأكيد الدفع وتفعيل الاشتراك.' : 'تم رفض الإيصال وإبلاغ ولي الأمر.',
  });
}

const installmentDecisionSchema = z.object({
  installmentId: z.uuid('قسط غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(500, 'الملاحظة طويلة جدًا').optional(),
});

/** قرار على إيصال قسط لاحق (القسط الأول يقرره الإداري من الاشتراك نفسه). */
export async function decideInstallmentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canConfirmPayments');
  const parsed = parseInput(installmentDecisionSchema, {
    installmentId: formString(formData, 'installmentId'),
    decision: formString(formData, 'decision'),
    note: formString(formData, 'note'),
  });
  if (!parsed.success) return parsed;

  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لولي الأمر.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('admin_decide_installment', {
    p_installment: parsed.data.installmentId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) return dbFail('decideInstallment failed', error);

  revalidatePath('/admin/enrollments');
  revalidatePath('/admin/kpis');
  return ok({
    message: approve ? 'تم تأكيد القسط.' : 'تم رفض الإيصال وإبلاغ ولي الأمر.',
  });
}

/** بيانات التحويل التي تُعرض لأولياء الأمور. قيم تجارية تُدار من هنا لا من الكود. */
export async function updatePaymentSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageSettings');
  const parsed = parseInput(paymentSettingsSchema, {
    instapay: formString(formData, 'instapay'),
    vodafoneCash: formString(formData, 'vodafoneCash'),
  });
  if (!parsed.success) return parsed;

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
    log.error('updatePaymentSettings failed', { code: error.code });
    return fail(UNEXPECTED_ERROR);
  }

  revalidatePath('/admin/settings');
  return ok({ message: 'حُفظت بيانات التحويل.' });
}
