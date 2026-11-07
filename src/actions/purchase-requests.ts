'use server';

import { revalidatePath } from 'next/cache';

import { isFeatureEnabled } from '@/data/feature-flags';
import { hasSeparateGuardian } from '@/data/purchase-requests';
import { requireGuardianAccount, requireRole } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import {
  cancelRequestSchema,
  decideRequestSchema,
  sendRequestSchema,
} from '@/lib/requests/schemas';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { createServerSupabase } from '@/lib/supabase/server';

function revalidateRequests() {
  revalidatePath('/student/requests');
  revalidatePath('/account/requests');
  revalidatePath('/account');
}

/** الطالب يرسل طلب باقة أو ورشة لولي أمره. الدفع والاشتراك لا يحدثان هنا أبدًا. */
export async function sendPurchaseRequestAction(
  _prev: ActionState<{ message: string; sent: true }>,
  formData: FormData,
): Promise<ActionState<{ message: string; sent: true }>> {
  const profile = await requireRole(['student', 'member']);
  if (!(await isFeatureEnabled('requests.student_open'))) {
    return fail(FEATURE_CLOSED_MESSAGES['requests.student_open']);
  }
  if (!(await hasSeparateGuardian(profile.id))) {
    return fail('الطلب لحسابات الأبناء المرتبطة بولي أمر.');
  }
  const kind = formString(formData, 'kind');
  const parsed = parseInput(sendRequestSchema, {
    kind,
    planId: formString(formData, 'planId'),
    sessionId: formString(formData, 'sessionId'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;

  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const d = parsed.data;
  const { error } = await supabase.rpc('request_purchase', {
    p_kind: d.kind,
    ...(d.kind === 'plan' ? { p_plan: d.planId } : { p_session: d.sessionId }),
    ...(d.note ? { p_note: d.note } : {}),
  });
  if (error) return dbFail('sendPurchaseRequest failed', error);
  revalidateRequests();
  return ok({ message: 'أُرسل طلبك إلى ولي أمرك.', sent: true });
}

export async function cancelPurchaseRequestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['student', 'member']);
  const parsed = parseInput(cancelRequestSchema, { requestId: formString(formData, 'requestId') });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('cancel_purchase_request', { p_id: parsed.data.requestId });
  if (error) return dbFail('cancelPurchaseRequest failed', error);
  revalidateRequests();
  return ok({ message: 'أُلغي الطلب.' });
}

/** ولي الأمر يوافق أو يعتذر. الموافقة تفتح له خطوة الاشتراك/الحجز ولا تنفذها. */
export async function decidePurchaseRequestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireGuardianAccount();
  const parsed = parseInput(decideRequestSchema, {
    requestId: formString(formData, 'requestId'),
    approve: formString(formData, 'approve'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('decide_purchase_request', {
    p_id: parsed.data.requestId,
    p_approve: parsed.data.approve,
    ...(parsed.data.note ? { p_note: parsed.data.note } : {}),
  });
  if (error) return dbFail('decidePurchaseRequest failed', error);
  revalidateRequests();
  return ok({ message: parsed.data.approve ? 'تمت الموافقة.' : 'تم الاعتذار عن الطلب.' });
}
