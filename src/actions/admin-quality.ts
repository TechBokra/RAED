'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { log } from '@/lib/log';
import {
  justifySchema,
  noShowSchema,
  SUPERVISION_KEY,
  supervisionFormSchema,
} from '@/lib/quality/supervision';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { qaReviewSchema } from '@/lib/session-support/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

/** مراجعة جودة لجلسة مكتملة. المراجع هو المستخدم الحالي (تفرضه سياسة القاعدة أيضًا). */
export async function addQaReviewAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canReviewQuality');
  const parsed = parseInput(qaReviewSchema, {
    sessionId: formOptional(formData, 'sessionId'),
    score: formOptional(formData, 'score'),
    notes: formOptional(formData, 'notes'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.from('session_qa_reviews').insert({
    session_id: parsed.data.sessionId,
    reviewer_id: profile.id,
    score: parsed.data.score,
    notes: parsed.data.notes ?? null,
  });
  if (error) {
    log.error('addQaReview failed', { code: error.code });
    return fail(error.code === '42501' ? 'ليست لديك صلاحية على هذه الجلسة.' : UNEXPECTED_ERROR);
  }
  revalidatePath('/admin/quality');
  return ok({ message: 'سُجّلت مراجعة الجودة.' });
}

/** ضبط الإشراف: مدربون لكل مشرف، الجلسات الأولى المراجَعة، ونسبة العينة. القاعدة تتحقق وتدقّق. */
export async function saveSupervisionAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(supervisionFormSchema, {
    traineesPerSupervisor: formString(formData, 'traineesPerSupervisor'),
    firstSessionsReviewed: formString(formData, 'firstSessionsReviewed'),
    samplePercent: formString(formData, 'samplePercent'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_quality_setting', {
    p_key: SUPERVISION_KEY,
    p_value: parsed.data,
  });
  if (error) return dbFail('saveSupervision failed', error);
  revalidatePath('/admin/quality');
  return ok({ message: 'حُفظ إعداد الإشراف.' });
}

/** تسجيل عدم حضور المدرب لجلسة فات موعدها: تؤجَّل الجلسة وما بعدها فلا يخسر الطفل جلسة. */
export async function recordNoShowAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(noShowSchema, {
    sessionId: formString(formData, 'sessionId'),
    note: formString(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_record_instructor_no_show', {
    p_session: parsed.data.sessionId,
    p_note: parsed.data.note,
  });
  if (error) return dbFail('recordNoShow failed', error);
  revalidatePath('/admin/quality');
  return ok({ message: 'سُجّل الغياب وأُجّلت الجلسة وما بعدها وأُشعرت الأسرة.' });
}

/** تبرير غياب مدرب أو سحب التبرير. */
export async function setAbsenceJustifiedAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(justifySchema, {
    absenceId: formString(formData, 'absenceId'),
    justified: formString(formData, 'justified'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_absence_justified', {
    p_absence: parsed.data.absenceId,
    p_justified: parsed.data.justified === 'true',
  });
  if (error) return dbFail('setAbsenceJustified failed', error);
  revalidatePath('/admin/quality');
  return ok({ message: parsed.data.justified === 'true' ? 'بُرّر الغياب.' : 'سُحب التبرير.' });
}
