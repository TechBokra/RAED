'use server';

import { revalidatePath } from 'next/cache';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';
import { changeDecisionSchema, incidentUpdateSchema } from '@/lib/support/schemas';

export type SupportAdminState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

/** قرار على طلب تغيير موعد. الدالة في القاعدة تتحقق من الصلاحية وتعارض مواعيد المدرب وتُشعر الأطراف. */
export async function decideSessionChangeAction(
  _prev: SupportAdminState,
  formData: FormData,
): Promise<SupportAdminState> {
  await requirePermission('canManageEnrollments');
  const parsed = changeDecisionSchema.safeParse({
    requestId: str(formData, 'requestId'),
    decision: str(formData, 'decision'),
    note: str(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لصاحب الطلب.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.rpc('decide_session_change', {
    p_request: parsed.data.requestId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('decideSessionChange failed', { code: error.code });
    return fail(error.code === '23514' ? error.message : UNEXPECTED_ERROR);
  }

  revalidatePath('/admin/session-changes');
  revalidatePath('/admin');
  revalidatePath('/account/sessions');
  return ok({
    message: approve ? 'تمت الموافقة وتحديث موعد الجلسة.' : 'تم رفض الطلب وإبلاغ صاحبه.',
  });
}

/**
 * تحديث حالة بلاغ وكتابة ملاحظة الحل. التوقيع والوقت يضعهما مُشغِّل القاعدة (لا يُرسلان من العميل)،
 * ولا يمكن تعديل نص البلاغ ولا فئته ولا خطورته.
 */
export async function updateIncidentAction(
  _prev: SupportAdminState,
  formData: FormData,
): Promise<SupportAdminState> {
  await requirePermission('canManageIncidents');
  const parsed = incidentUpdateSchema.safeParse({
    incidentId: str(formData, 'incidentId'),
    status: str(formData, 'status'),
    note: str(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  if (parsed.data.status === 'resolved' && !parsed.data.note) {
    return fail('اكتب ملاحظة الحل قبل إغلاق البلاغ.', 'note');
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error, data } = await supabase
    .from('session_incidents')
    .update({
      status: parsed.data.status,
      resolution_note: parsed.data.note ?? null,
    })
    .eq('id', parsed.data.incidentId)
    .select('id');
  if (error) {
    console.error('updateIncident failed', { code: error.code });
    return fail(error.code === '42501' ? error.message : UNEXPECTED_ERROR);
  }
  if (data.length === 0) return fail('البلاغ غير موجود أو ليس لك صلاحية عليه.');

  revalidatePath('/admin/incidents');
  revalidatePath('/admin');
  return ok({ message: 'تم تحديث البلاغ.' });
}
