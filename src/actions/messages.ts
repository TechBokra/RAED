'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { isFeatureEnabled } from '@/data/feature-flags';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission, requireRole } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formString } from '@/lib/forms';
import {
  coachMessageSchema,
  hideMessageSchema,
  trainerMessageSchema,
} from '@/lib/messages/schemas';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * رسائل المنصة. كل الكتابة عبر دوال القاعدة التي تتحقق من الصفة (المدرب المسند، ولي أمر الاشتراك)
 * ومن منع بيانات التواصل الخارجي والحدّ اليومي؛ الدور هنا بوابة أولى ومفتاح الإطلاق يُفرَض في الخادم.
 */

/** رسالة المدرب الأسبوعية للطفل (إنشاء أو تعديل رسالة هذا الأسبوع). */
export async function sendCoachMessageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  if (!(await isFeatureEnabled('messages.coach'))) {
    return fail(FEATURE_CLOSED_MESSAGES['messages.coach']);
  }
  const parsed = coachMessageSchema.safeParse({
    enrollmentId: formString(formData, 'enrollmentId'),
    body: formString(formData, 'body'),
  });
  if (!parsed.success) {
    const issue = firstIssue(parsed.error);
    return fail(issue.message, issue.field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('send_coach_message', {
    p_enrollment: parsed.data.enrollmentId,
    p_body: parsed.data.body,
  });
  if (error) {
    console.error('sendCoachMessage failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/instructor/messages');
  revalidatePath('/student/message');
  revalidatePath('/student');
  return ok({ message: 'حُفظت رسالة الأسبوع وسيراها الطفل.' });
}

/** رسالة أو طلب لقاء بين ولي الأمر ومدرب اشتراكه. */
export async function sendTrainerMessageAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['guardian', 'member', 'instructor']);
  if (!(await isFeatureEnabled('messages.parent_trainer'))) {
    return fail(FEATURE_CLOSED_MESSAGES['messages.parent_trainer']);
  }
  const parsed = trainerMessageSchema.safeParse({
    enrollmentId: formString(formData, 'enrollmentId'),
    body: formString(formData, 'body'),
    kind: formString(formData, 'kind'),
  });
  if (!parsed.success) {
    const issue = firstIssue(parsed.error);
    return fail(issue.message, issue.field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('send_trainer_message', {
    p_enrollment: parsed.data.enrollmentId,
    p_body: parsed.data.body,
    p_kind: parsed.data.kind,
  });
  if (error) {
    console.error('sendTrainerMessage failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  const id = parsed.data.enrollmentId;
  revalidatePath(`/account/messages/${id}`);
  revalidatePath(`/instructor/messages/${id}`);
  revalidatePath('/account/messages');
  revalidatePath('/instructor/messages');
  revalidatePath('/admin/messages');
  return ok({
    message: parsed.data.kind === 'meeting_request' ? 'أُرسل طلب اللقاء.' : 'أُرسلت الرسالة.',
  });
}

const idSchema = z.uuid();

/** يُستدعى من العميل عند فتح رسالة الطفل. بلا revalidate عمدًا (لا حلقة إعادة رسم). */
export async function markCoachMessageReadAction(messageId: string): Promise<void> {
  await requireRole(['student', 'member']);
  if (!idSchema.safeParse(messageId).success) return;
  const supabase = await createServerSupabase();
  if (!supabase) return;
  const { error } = await supabase.rpc('mark_coach_message_read', { p_message: messageId });
  if (error) console.error('markCoachMessageRead failed', { code: error.code });
}

/** يُستدعى من العميل عند فتح المحادثة لتعليم رسائل الطرف الآخر مقروءة. */
export async function markThreadReadAction(enrollmentId: string): Promise<void> {
  await requireRole(['guardian', 'member', 'instructor']);
  if (!idSchema.safeParse(enrollmentId).success) return;
  const supabase = await createServerSupabase();
  if (!supabase) return;
  const { error } = await supabase.rpc('mark_trainer_thread_read', { p_enrollment: enrollmentId });
  if (error) console.error('markThreadRead failed', { code: error.code });
}

/** إخفاء/إظهار رسالة (الإدارة). يُسجَّل في سجل التدقيق من القاعدة. */
export async function setMessageHiddenAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageUsers');
  const parsed = hideMessageSchema.safeParse({
    kind: formString(formData, 'kind'),
    id: formString(formData, 'id'),
    hidden: formString(formData, 'hidden') === 'true',
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_message_hidden', {
    p_kind: parsed.data.kind,
    p_id: parsed.data.id,
    p_hidden: parsed.data.hidden,
  });
  if (error) {
    console.error('setMessageHidden failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/messages');
  revalidatePath('/student/message');
  revalidatePath('/account/messages');
  return ok({ message: parsed.data.hidden ? 'أُخفيت الرسالة.' : 'أُعيدت الرسالة.' });
}
