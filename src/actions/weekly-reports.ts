'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission, requireRole } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { generateWeeklyReports } from '@/lib/jobs/generate-weekly-reports';
import { publishReportSchema } from '@/lib/reports/weekly';
import {
  type ActionState,
  type AdminPayload,
  fail,
  ok,
  SERVICE_UNAVAILABLE,
  UNEXPECTED_ERROR,
} from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * نشر التقرير الأسبوعي مع توصية المدرب. الدالة في القاعدة تتحقق أن المستخدم هو المدرب المسند
 * أو يملك canManageUsers؛ الدور هنا بوابة أولى فقط.
 */
export async function publishWeeklyReportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor', 'general_supervisor', 'super_admin']);
  const parsed = publishReportSchema.safeParse({
    reportId: formString(formData, 'reportId'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('publish_weekly_report', {
    p_report: parsed.data.reportId,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('publishWeeklyReport failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/instructor/reports');
  revalidatePath('/admin/reports');
  revalidatePath('/account/reports');
  return ok({ message: 'نُشر التقرير وأُبلغ ولي الأمر.' });
}

/** توليد مسودات الأسبوع الماضي الآن (للإدارة): بديل يدوي لمهمة السبت المجدولة. آمن لإعادة التشغيل. */
export async function generateWeeklyReportsAction(
  _prev: ActionState<AdminPayload>,
  _formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  const result = await generateWeeklyReports();
  if (!result.ok) {
    return fail(
      result.reason === 'not_configured'
        ? 'مفتاح خدمة قاعدة البيانات غير مضبوط على الخادم (راجع متغيرات Vercel).'
        : UNEXPECTED_ERROR,
    );
  }
  revalidatePath('/admin/reports');
  return ok({ message: `حُدّثت ${result.generated} مسودة لأسبوع يبدأ ${result.week}.` });
}
