'use server';

import { revalidatePath } from 'next/cache';
import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import { sessionReportSchema } from '@/lib/instructor/schemas';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export type ReportFormState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** تقرير الجلسة. دالة القاعدة تتحقق أن الجلسة له وأن موعدها مضى، وتمنح نقاط الحضور للطفل. */
export async function submitSessionReportAction(
  _prev: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  await requireRole(['instructor']);
  const parsed = sessionReportSchema.safeParse({
    sessionId: str(formData, 'sessionId'),
    attendance: str(formData, 'attendance'),
    participation: str(formData, 'participation'),
    objectivesMet: str(formData, 'objectivesMet'),
    summary: str(formData, 'summary'),
    homeRecommendation: str(formData, 'homeRecommendation'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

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
    return fail(
      error.code === '23514' || error.code === '42501' ? error.message : UNEXPECTED_ERROR,
    );
  }

  revalidatePath('/instructor');
  return ok({ message: 'حُفظ التقرير وأُرسل لولي الأمر.' });
}
