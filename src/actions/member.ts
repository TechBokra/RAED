'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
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
