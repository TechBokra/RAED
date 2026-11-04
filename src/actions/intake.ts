'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requireGuardianAccount, requirePermission, requireRole } from '@/lib/auth/session';
import { cairoLocalToIso } from '@/lib/cairo-time';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { COACH_ITEM_IDS, INTAKE_VERSION, PARENT_ITEM_IDS } from '@/lib/intake/questionnaire';
import {
  cancelIntroSchema,
  coachObservationSchema,
  collectRatings,
  intakeSchema,
  requestIntroSchema,
  scheduleIntroSchema,
} from '@/lib/intake/schemas';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** ولي الأمر يرسل (أو يحدّث) استبيان ابنه التعريفي. */
export async function submitIntakeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = intakeSchema.safeParse({
    childId: formString(formData, 'childId'),
    ratings: collectRatings(formData, PARENT_ITEM_IDS),
    goals: formOptional(formData, 'goals'),
    concerns: formOptional(formData, 'concerns'),
    strengths: formOptional(formData, 'strengths'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('submit_intake_assessment', {
    p_child: parsed.data.childId,
    p_version: INTAKE_VERSION,
    p_ratings: parsed.data.ratings,
    ...(parsed.data.goals ? { p_goals: parsed.data.goals } : {}),
    ...(parsed.data.concerns ? { p_concerns: parsed.data.concerns } : {}),
    ...(parsed.data.strengths ? { p_strengths: parsed.data.strengths } : {}),
  });
  if (error) {
    console.error('submitIntake failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath(`/account/intake/${parsed.data.childId}`);
  return ok({ message: 'حفظنا استبيان ابنك. شكرًا لوقتك.' });
}

/** ولي الأمر يطلب الجلسة التعريفية المجانية. */
export async function requestIntroAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = requestIntroSchema.safeParse({
    childId: formString(formData, 'childId'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('request_intro_session', {
    p_child: parsed.data.childId,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('requestIntro failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath(`/account/intake/${parsed.data.childId}`);
  revalidatePath('/admin/intake');
  return ok({ message: 'وصل طلبك. سنحدد موعدًا مع مدرب ونبلغك.' });
}

/** الإدارة تجدول الجلسة التعريفية: مدرب + موعد (بتوقيت القاهرة) + رابط اختياري. */
export async function scheduleIntroAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  const iso = cairoLocalToIso(formString(formData, 'scheduledLocal'));
  if (!iso) return fail('موعد غير صالح');
  const parsed = scheduleIntroSchema.safeParse({
    requestId: formString(formData, 'requestId'),
    instructorId: formString(formData, 'instructorId'),
    scheduledAt: iso,
    meetingUrl: formOptional(formData, 'meetingUrl'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_update_intro_session', {
    p_request: parsed.data.requestId,
    p_status: 'scheduled',
    p_instructor: parsed.data.instructorId,
    p_at: parsed.data.scheduledAt,
    ...(parsed.data.meetingUrl ? { p_url: parsed.data.meetingUrl } : {}),
  });
  if (error) {
    console.error('scheduleIntro failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/intake');
  return ok({ message: 'جُدولت الجلسة وأُبلغ ولي الأمر والمدرب.' });
}

export async function cancelIntroAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  const parsed = cancelIntroSchema.safeParse({ requestId: formString(formData, 'requestId') });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_update_intro_session', {
    p_request: parsed.data.requestId,
    p_status: 'cancelled',
  });
  if (error) {
    console.error('cancelIntro failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/intake');
  return ok({ message: 'أُلغي الطلب.' });
}

/** المدرب يسجل ملاحظاته الأولية بعد الجلسة التعريفية. */
export async function submitCoachObservationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = coachObservationSchema.safeParse({
    introId: formString(formData, 'introId'),
    ratings: collectRatings(formData, COACH_ITEM_IDS),
    summary: formString(formData, 'summary'),
    domain: formOptional(formData, 'domain'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('submit_coach_observation', {
    p_intro: parsed.data.introId,
    p_ratings: parsed.data.ratings,
    p_summary: parsed.data.summary,
    ...(parsed.data.domain ? { p_domain: parsed.data.domain } : {}),
  });
  if (error) {
    console.error('submitCoachObservation failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/instructor/intro');
  revalidatePath('/admin/intake');
  return ok({ message: 'حفظنا ملاحظاتك. شكرًا.' });
}
