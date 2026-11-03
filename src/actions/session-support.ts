'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { firstIssue } from '@/lib/auth/schemas';
import { requireUser } from '@/lib/auth/session';
import { cairoLocalToIso } from '@/lib/cairo-time';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { changeRequestSchema, feedbackSchema, incidentSchema } from '@/lib/session-support/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

function refresh(sessionId: string) {
  revalidatePath('/account/sessions');
  revalidatePath(`/account/sessions/${sessionId}`);
  revalidatePath(`/instructor/sessions/${sessionId}`);
  revalidatePath('/admin/session-changes');
  revalidatePath('/admin/incidents');
  revalidatePath('/admin');
}

/** طلب تغيير موعد جلسة. القاعدة تفرض 24 ساعة ومرتين ولا تعارض مع جلسات المدرب (عند القرار). */
export async function requestSessionChangeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = changeRequestSchema.safeParse({
    sessionId: formOptional(formData, 'sessionId'),
    proposedLocal: formOptional(formData, 'proposedLocal'),
    reason: formOptional(formData, 'reason'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const proposedAt = cairoLocalToIso(parsed.data.proposedLocal);
  if (!proposedAt) return fail('الموعد المقترح غير صالح.', 'proposedLocal');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('request_session_change', {
    p_session: parsed.data.sessionId,
    p_proposed_at: proposedAt,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error('requestSessionChange failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  refresh(parsed.data.sessionId);
  return ok({ message: 'أُرسل طلب تغيير الموعد. ستصلك نتيجة القرار.' });
}

const cancelSchema = z.object({ requestId: z.uuid('طلب غير صالح'), sessionId: z.uuid() });

export async function cancelSessionChangeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = cancelSchema.safeParse({
    requestId: formOptional(formData, 'requestId'),
    sessionId: formOptional(formData, 'sessionId'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('cancel_session_change', {
    p_request: parsed.data.requestId,
  });
  if (error) {
    console.error('cancelSessionChange failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  refresh(parsed.data.sessionId);
  return ok({ message: 'أُلغي الطلب.' });
}

/**
 * بلاغ عن جلسة. «سلامة الطفل» و«القلق النفسي» عاجلان دائمًا في القاعدة مهما اختار المُبلّغ،
 * وتصل الإدارة إشعارًا فوريًا. لا نكتب نص البلاغ في السجلات (بيانات طفل).
 */
export async function reportIncidentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = incidentSchema.safeParse({
    sessionId: formOptional(formData, 'sessionId'),
    category: formOptional(formData, 'category'),
    severity: formOptional(formData, 'severity') ?? 'normal',
    description: formOptional(formData, 'description'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const d = parsed.data;
  const { error } = await supabase.rpc('report_incident', {
    p_session: d.sessionId,
    p_category: d.category,
    p_severity: d.severity,
    p_description: d.description,
  });
  if (error) {
    console.error('reportIncident failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  refresh(d.sessionId);
  const urgent = d.category === 'child_safety' || d.category === 'wellbeing_concern';
  return ok({
    message: urgent
      ? 'وصل بلاغك إلى الإدارة بصفة عاجلة وسنتابعه فورًا.'
      : 'وصل بلاغك إلى الإدارة وسنتابعه.',
  });
}

/** تقييم ولي الأمر للجلسة بعد اكتمالها (مرة واحدة). */
export async function submitFeedbackAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const parsed = feedbackSchema.safeParse({
    sessionId: formOptional(formData, 'sessionId'),
    understanding: formOptional(formData, 'understanding'),
    comfort: formOptional(formData, 'comfort'),
    wantsToContinue: formOptional(formData, 'wantsToContinue'),
    comment: formOptional(formData, 'comment'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const d = parsed.data;
  const { error } = await supabase.rpc('submit_session_feedback', {
    p_session: d.sessionId,
    p_understanding: d.understanding,
    p_comfort: d.comfort,
    p_wants_to_continue: d.wantsToContinue === 'yes',
    ...(d.comment ? { p_comment: d.comment } : {}),
  });
  if (error) {
    console.error('submitFeedback failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  refresh(d.sessionId);
  return ok({ message: 'شكرًا لتقييمك. يساعدنا على تحسين الجلسات.' });
}
