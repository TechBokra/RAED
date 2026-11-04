'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission, requireRole } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formString } from '@/lib/forms';
import { LINK_STATUS_MESSAGES, linkCodeSchema } from '@/lib/members/link-code';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * ربط «المستخدم» (13–18) بولي أمره. الكود يولّده المستخدم، وولي الأمر يعاينه ثم يؤكد.
 * التحقق الحقيقي (الصفة، الصلاحية، الحدّ، الاستعمال مرة واحدة) داخل دوال القاعدة.
 */

/** يولّد كودًا جديدًا (يُبطل السابق) ويعود لصفحة المستخدم. */
export async function createLinkCodeAction(): Promise<void> {
  await requireRole(['member']);
  const supabase = await createServerSupabase();
  if (!supabase) redirect('/member?e=service');
  const { error } = await supabase.rpc('create_member_link_code');
  if (error) {
    console.error('createLinkCode failed', { code: error.code });
    redirect('/member?e=failed');
  }
  revalidatePath('/member');
  redirect('/member');
}

export type LinkPreview = { message: string; code: string; name: string; age: number };

/** ولي الأمر: معاينة صاحب الكود (الاسم والعمر) قبل التأكيد. */
export async function previewMemberLinkAction(
  _prev: ActionState<LinkPreview>,
  formData: FormData,
): Promise<ActionState<LinkPreview>> {
  await requireRole(['guardian']);
  const parsed = linkCodeSchema.safeParse({ code: formString(formData, 'code') });
  if (!parsed.success) {
    const issue = firstIssue(parsed.error);
    return fail(issue.message, issue.field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase.rpc('preview_member_link', { p_code: parsed.data.code });
  if (error) {
    console.error('previewMemberLink failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  const r = (data ?? {}) as { status?: string; member_name?: string; age?: number };
  if (r.status !== 'ok') {
    return fail(LINK_STATUS_MESSAGES[r.status ?? ''] ?? UNEXPECTED_ERROR, 'code');
  }
  return ok({
    message: 'تأكد أن هذا ابنك ثم أكّد الربط.',
    code: parsed.data.code,
    name: r.member_name ?? '',
    age: r.age ?? 0,
  });
}

/** ولي الأمر: تأكيد الربط (يُنشئ ملف الطفل تحت حسابه). */
export async function redeemMemberLinkAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['guardian']);
  const parsed = linkCodeSchema.safeParse({ code: formString(formData, 'code') });
  if (!parsed.success) {
    const issue = firstIssue(parsed.error);
    return fail(issue.message, issue.field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { data, error } = await supabase.rpc('redeem_member_link', { p_code: parsed.data.code });
  if (error) {
    console.error('redeemMemberLink failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  const r = (data ?? {}) as { status?: string };
  if (r.status !== 'ok') {
    return fail(LINK_STATUS_MESSAGES[r.status ?? ''] ?? UNEXPECTED_ERROR, 'code');
  }
  revalidatePath('/account');
  return ok({ message: 'تم ربط حساب ابنك. يظهر الآن ضمن أبنائك ويمكنك الاشتراك له.' });
}

/** «مستخدم» عمره 18 فأكثر: يبدأ مسارًا مستقلًا (يشترك ويدفع ويتابع بنفسه). القاعدة ترفض من هو دون 18. */
export async function startIndependentAction(): Promise<void> {
  await requireRole(['member']);
  const supabase = await createServerSupabase();
  if (!supabase) redirect('/member?e=service');
  const { error } = await supabase.rpc('start_independent_member');
  if (error) {
    console.error('startIndependent failed', { code: error.code });
    redirect('/member?e=failed');
  }
  revalidatePath('/member');
  redirect('/account');
}

const unlinkSchema = z.object({
  memberId: z.uuid('حساب غير صالح'),
  reason: z.string().trim().min(3, 'اكتب سبب فك الربط').max(300, 'السبب طويل جدًا'),
});

/** الإدارة: فك ربط مستخدم بولي أمره. القاعدة ترفض مع اشتراك جارٍ أو مسار مستقل. */
export async function unlinkMemberAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageUsers');
  const parsed = unlinkSchema.safeParse({
    memberId: formString(formData, 'memberId'),
    reason: formString(formData, 'reason'),
  });
  if (!parsed.success) {
    const issue = firstIssue(parsed.error);
    return fail(issue.message, issue.field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_unlink_member', {
    p_member: parsed.data.memberId,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error('unlinkMember failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/members');
  return ok({ message: 'تم فك الربط. يستطيع المستخدم توليد كود جديد.' });
}
