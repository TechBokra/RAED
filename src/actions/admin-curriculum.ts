'use server';

import { revalidatePath } from 'next/cache';
import { planActiveSchema, planPriceSchema, sessionStatusSchema } from '@/lib/admin/schemas';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminActionState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

/** رسائل مُشغِّلات القاعدة (كود 23514) عربية مكتوبة لهذا الغرض، فنعرضها. غيرها لا نعرضه. */
function dbMessage(error: { code?: string; message: string }): string {
  return error.code === '23514' ? error.message : UNEXPECTED_ERROR;
}

/** اعتماد جلسة منهج أو إرجاعها مسودة. صلاحية canManageContent (تفرضها القاعدة أيضًا). */
export async function setSessionStatusAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const profile = await requirePermission('canManageContent');
  const parsed = sessionStatusSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    status: str(formData, 'status'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const approving = parsed.data.status === 'approved';
  const { data, error } = await supabase
    .from('program_sessions')
    .update(
      approving
        ? { status: 'approved', approved_by: profile.id, approved_at: new Date().toISOString() }
        : { status: 'draft', approved_by: null, approved_at: null },
    )
    .eq('id', parsed.data.sessionId)
    .select('id');
  if (error) {
    console.error('setSessionStatus failed', { code: error.code });
    return fail(dbMessage(error));
  }
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الجلسة.');

  revalidatePath('/admin/curriculum');
  revalidatePath('/admin/plans');
  revalidatePath('/admin');
  return ok({ message: approving ? 'تم اعتماد الجلسة.' : 'أُعيدت الجلسة إلى مسودة.' });
}

/** تفعيل/إيقاف خطة. القاعدة ترفض التفعيل إن لم يكتمل اعتماد جلسات الخطة (ADR 0006). */
export async function setPlanActiveAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requirePermission('canManageContent');
  const parsed = planActiveSchema.safeParse({
    planId: str(formData, 'planId'),
    active: str(formData, 'active'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { data, error } = await supabase
    .from('program_plans')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.planId)
    .select('id');
  if (error) {
    console.error('setPlanActive failed', { code: error.code });
    return fail(dbMessage(error));
  }
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الخطة.');

  revalidatePath('/admin/plans');
  revalidatePath('/admin');
  return ok({ message: parsed.data.active ? 'فُعِّلت الخطة.' : 'أُوقفت الخطة.' });
}

export async function updatePlanPriceAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  await requirePermission('canManageContent');
  const parsed = planPriceSchema.safeParse({
    planId: str(formData, 'planId'),
    price: str(formData, 'price'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message, 'price');

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { data, error } = await supabase
    .from('program_plans')
    .update({ price_total: parsed.data.price })
    .eq('id', parsed.data.planId)
    .select('id');
  if (error) {
    console.error('updatePlanPrice failed', { code: error.code });
    return fail(dbMessage(error));
  }
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الخطة.');

  revalidatePath('/admin/plans');
  return ok({ message: 'حُدِّث السعر.' });
}
