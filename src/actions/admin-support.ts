'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { changeDecisionSchema, incidentUpdateSchema } from '@/lib/session-support/schemas';
import { createServerSupabase } from '@/lib/supabase/server';

/** قرار على طلب تغيير موعد. الدالة في القاعدة تتحقق من الصلاحية وتعارض مواعيد المدرب وتُشعر الأطراف. */
export async function decideSessionChangeAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageEnrollments');
  const parsed = changeDecisionSchema.safeParse({
    requestId: formOptional(formData, 'requestId'),
    decision: formOptional(formData, 'decision'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const approve = parsed.data.decision === 'approve';
  if (!approve && !parsed.data.note) return fail('اكتب سبب الرفض ليصل لصاحب الطلب.', 'note');

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('decide_session_change', {
    p_request: parsed.data.requestId,
    p_approve: approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('decideSessionChange failed', { code: error.code });
    return fail(dbUserMessage(error));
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
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageIncidents');
  const parsed = incidentUpdateSchema.safeParse({
    incidentId: formOptional(formData, 'incidentId'),
    status: formOptional(formData, 'status'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  if (parsed.data.status === 'resolved' && !parsed.data.note) {
    return fail('اكتب ملاحظة الحل قبل إغلاق البلاغ.', 'note');
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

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
    return fail(dbUserMessage(error));
  }
  if (data.length === 0) return fail('البلاغ غير موجود أو ليس لك صلاحية عليه.');

  revalidatePath('/admin/incidents');
  revalidatePath('/admin');
  return ok({ message: 'تم تحديث البلاغ.' });
}
