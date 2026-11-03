'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { firstIssue } from '@/lib/auth/schemas';
import { requireUser } from '@/lib/auth/session';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import {
  cairoLocalToIso,
  changeRequestSchema,
  feedbackSchema,
  incidentSchema,
} from '@/lib/support/schemas';

export type SupportFormState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** رسائل القاعدة المقصودة للمستخدم (قيود الأعمال 23514 والصلاحية 42501) تُعرض؛ غيرها يُستبدل. */
function userFacing(code: string | undefined, message: string): string {
  return code === '23514' || code === '42501' ? message : UNEXPECTED_ERROR;
}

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
  _prev: SupportFormState,
  formData: FormData,
): Promise<SupportFormState> {
  await requireUser();
  const parsed = changeRequestSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    proposedLocal: str(formData, 'proposedLocal'),
    reason: str(formData, 'reason'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const proposedAt = cairoLocalToIso(parsed.data.proposedLocal);
  if (!proposedAt) return fail('الموعد المقترح غير صالح.', 'proposedLocal');

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.rpc('request_session_change', {
    p_session: parsed.data.sessionId,
    p_proposed_at: proposedAt,
    p_reason: parsed.data.reason,
  });
  if (error) {
    console.error('requestSessionChange failed', { code: error.code });
    return fail(userFacing(error.code, error.message));
  }
  refresh(parsed.data.sessionId);
  return ok({ message: 'أُرسل طلب تغيير الموعد. ستصلك نتيجة القرار.' });
}

const cancelSchema = z.object({ requestId: z.uuid('طلب غير صالح'), sessionId: z.uuid() });

export async function cancelSessionChangeAction(
  _prev: SupportFormState,
  formData: FormData,
): Promise<SupportFormState> {
  await requireUser();
  const parsed = cancelSchema.safeParse({
    requestId: str(formData, 'requestId'),
    sessionId: str(formData, 'sessionId'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.rpc('cancel_session_change', {
    p_request: parsed.data.requestId,
  });
  if (error) {
    console.error('cancelSessionChange failed', { code: error.code });
    return fail(userFacing(error.code, error.message));
  }
  refresh(parsed.data.sessionId);
  return ok({ message: 'أُلغي الطلب.' });
}

/**
 * بلاغ عن جلسة. «سلامة الطفل» و«القلق النفسي» عاجلان دائمًا في القاعدة مهما اختار المُبلّغ،
 * وتصل الإدارة إشعارًا فوريًا. لا نكتب نص البلاغ في السجلات (بيانات طفل).
 */
export async function reportIncidentAction(
  _prev: SupportFormState,
  formData: FormData,
): Promise<SupportFormState> {
  await requireUser();
  const parsed = incidentSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    category: str(formData, 'category'),
    severity: str(formData, 'severity') ?? 'normal',
    description: str(formData, 'description'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const d = parsed.data;
  const { error } = await supabase.rpc('report_incident', {
    p_session: d.sessionId,
    p_category: d.category,
    p_severity: d.severity,
    p_description: d.description,
  });
  if (error) {
    console.error('reportIncident failed', { code: error.code });
    return fail(userFacing(error.code, error.message));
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
  _prev: SupportFormState,
  formData: FormData,
): Promise<SupportFormState> {
  await requireUser();
  const parsed = feedbackSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    understanding: str(formData, 'understanding'),
    comfort: str(formData, 'comfort'),
    wantsToContinue: str(formData, 'wantsToContinue'),
    comment: str(formData, 'comment'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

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
    return fail(userFacing(error.code, error.message));
  }
  refresh(d.sessionId);
  return ok({ message: 'شكرًا لتقييمك. يساعدنا على تحسين الجلسات.' });
}
