'use server';

import { revalidatePath } from 'next/cache';

import {
  challengeStatusSchema,
  planActiveSchema,
  planPriceSchema,
  sessionStatusSchema,
} from '@/lib/admin/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** اعتماد جلسة منهج أو إرجاعها مسودة. صلاحية canManageContent (تفرضها القاعدة أيضًا). */
export async function setSessionStatusAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(sessionStatusSchema, {
    sessionId: formString(formData, 'sessionId'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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
  if (error) return dbFail('setSessionStatus failed', error);
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الجلسة.');

  revalidatePath('/admin/curriculum');
  revalidatePath('/admin/plans');
  revalidatePath('/admin');
  return ok({ message: approving ? 'تم اعتماد الجلسة.' : 'أُعيدت الجلسة إلى مسودة.' });
}

/** تفعيل/إيقاف خطة. القاعدة ترفض التفعيل إن لم يكتمل اعتماد جلسات الخطة (ADR 0006). */
export async function setPlanActiveAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageContent');
  const parsed = parseInput(planActiveSchema, {
    planId: formString(formData, 'planId'),
    active: formString(formData, 'active'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('program_plans')
    .update({ is_active: parsed.data.active })
    .eq('id', parsed.data.planId)
    .select('id');
  if (error) return dbFail('setPlanActive failed', error);
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الخطة.');

  invalidatePublic(PUBLIC_TAGS.plans);
  revalidatePath('/admin/plans');
  revalidatePath('/admin');
  return ok({ message: parsed.data.active ? 'فُعِّلت الخطة.' : 'أُوقفت الخطة.' });
}

export async function updatePlanPriceAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageContent');
  const parsed = parseInput(planPriceSchema, {
    planId: formString(formData, 'planId'),
    price: formString(formData, 'price'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('program_plans')
    .update({ price_total: parsed.data.price })
    .eq('id', parsed.data.planId)
    .select('id');
  if (error) return dbFail('updatePlanPrice failed', error);
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذه الخطة.');

  invalidatePublic(PUBLIC_TAGS.plans);
  revalidatePath('/admin/plans');
  return ok({ message: 'حُدِّث السعر.' });
}

/** نشر تحدٍّ (أو كل مسودات جلسة) أو إرجاعه لمسودة. النشر يعني: راجعته وصار يظهر للأطفال. */
export async function setChallengeStatusAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  const profile = await requirePermission('canManageContent');
  const parsed = parseInput(challengeStatusSchema, {
    itemId: formString(formData, 'itemId') || undefined,
    sessionId: formString(formData, 'sessionId') || undefined,
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const publishing = parsed.data.status === 'published';
  const patch = publishing
    ? {
        status: 'published' as const,
        reviewed_by: profile.id,
        reviewed_at: new Date().toISOString(),
      }
    : { status: 'draft' as const };

  let query = supabase.from('challenge_items').update(patch);
  query = parsed.data.itemId
    ? query.eq('id', parsed.data.itemId)
    : query
        .eq('program_session_id', parsed.data.sessionId ?? '')
        .eq('status', publishing ? 'draft' : 'published');
  const { data, error } = await query.select('id');

  if (error) return dbFail('setChallengeStatus failed', error);
  if (data.length === 0) return fail('لا شيء لتحديثه، أو لا تملك الصلاحية.');

  revalidatePath('/admin/challenges');
  return ok({
    message: publishing ? `نُشر ${data.length} تحدٍّ.` : `أُعيد ${data.length} تحدٍّ إلى مسودة.`,
  });
}
