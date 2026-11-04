'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { buildSchedule } from '@/lib/instructor/availability';
import { sessionReportSchema } from '@/lib/instructor/schemas';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** تقرير الجلسة. دالة القاعدة تتحقق أن الجلسة له وأن موعدها مضى، وتمنح نقاط الحضور للطفل. */
export async function submitSessionReportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = sessionReportSchema.safeParse({
    sessionId: formOptional(formData, 'sessionId'),
    attendance: formOptional(formData, 'attendance'),
    participation: formOptional(formData, 'participation'),
    objectivesMet: formOptional(formData, 'objectivesMet'),
    summary: formOptional(formData, 'summary'),
    homeRecommendation: formOptional(formData, 'homeRecommendation'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const d = parsed.data;
  const { error } = await supabase.rpc('submit_session_report', {
    p_session: d.sessionId,
    p_attendance: d.attendance,
    ...(d.attendance === 'present' && d.objectivesMet ? { p_objectives_met: d.objectivesMet } : {}),
    ...(d.attendance === 'present' && d.participation ? { p_participation: d.participation } : {}),
    ...(d.summary ? { p_summary: d.summary } : {}),
    ...(d.homeRecommendation ? { p_home_recommendation: d.homeRecommendation } : {}),
  });
  if (error) {
    console.error('submitSessionReport failed', { code: error.code });
    return fail(dbUserMessage(error));
  }

  revalidatePath('/instructor');
  return ok({ message: 'حُفظ التقرير وأُرسل لولي الأمر.' });
}

/** المدرب يحفظ أوقاته الأسبوعية المتاحة. القالب يُتحقق منه هنا وتعيد القاعدة التحقق (instructors_guard). */
export async function saveAvailabilityAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requireRole(['instructor']);
  const built = buildSchedule((name) => formString(formData, name));
  if (!built.ok) return fail(built.error);
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('instructors')
    .update({ weekly_schedule: built.schedule })
    .eq('user_id', profile.id)
    .select('id');
  if (error) {
    console.error('saveAvailability failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  if (data.length === 0) return fail('تعذّر حفظ أوقاتك. حدّث الصفحة وحاول مرة أخرى.');

  revalidatePath('/instructor/availability');
  return ok({
    message: built.schedule.length === 0 ? 'مُسحت أوقاتك المتاحة.' : 'حُفظت أوقاتك المتاحة.',
  });
}
