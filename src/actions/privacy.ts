'use server';

import { revalidatePath } from 'next/cache';

import { firstIssue } from '@/lib/auth/schemas';
import { requireGuardianAccount, requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { requestDataSchema, resolveDataRequestSchema } from '@/lib/privacy/schemas';
import { type ActionState, type AdminPayload, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const NIL_UUID = '00000000-0000-0000-0000-000000000000';

/** طلب ولي الأمر حذف حسابه/بيانات ابنه أو الحصول على نسخة. التنفيذ يدوي بعد مراجعة الإدارة. */
export async function requestDataAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = requestDataSchema.safeParse({
    kind: formString(formData, 'kind'),
    childId: formOptional(formData, 'childId'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('request_data_action', {
    p_kind: parsed.data.kind,
    // الدالة تتجاهل الابن لغير «حذف ابن»؛ المعرّف الصفري يطابق نوع الوسيط غير القابل للفراغ في الأنواع المولّدة.
    p_child: parsed.data.childId ?? NIL_UUID,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('requestData failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/account/privacy');
  revalidatePath('/admin/data-requests');
  return ok({ message: 'وصلنا طلبك. سنراجعه ونبلغك بالنتيجة هنا وعبر الإشعارات.' });
}

/** معالجة الإدارة للطلب: قيد المراجعة، مكتمل (بعد التنفيذ الفعلي)، أو مرفوض بسبب. */
export async function resolveDataRequestAction(
  _prev: ActionState<AdminPayload>,
  formData: FormData,
): Promise<ActionState<AdminPayload>> {
  await requirePermission('canManageUsers');
  const parsed = resolveDataRequestSchema.safeParse({
    requestId: formString(formData, 'requestId'),
    status: formString(formData, 'status'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_resolve_data_request', {
    p_request: parsed.data.requestId,
    p_status: parsed.data.status,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) {
    console.error('resolveDataRequest failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/data-requests');
  revalidatePath('/admin');
  return ok({ message: 'سُجّل القرار وأُبلغ ولي الأمر.' });
}
