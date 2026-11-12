'use server';

import { revalidatePath } from 'next/cache';

import { requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, formStrings, parseInput } from '@/lib/forms';
import { TEEN_PRIVACY_KEY, teenPrivacyFormSchema } from '@/lib/privacy/teen-policy';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { safeguardingFormSchema, triageFormSchema } from '@/lib/safeguarding/policy';
import { createServerSupabase } from '@/lib/supabase/server';

const PAGE = '/admin/safeguarding';

/** سرية المراهق: التفعيل والحد العمري والمجالات. القاعدة تتحقق من الصلاحية والقيم وتسجّل في التدقيق. */
export async function saveTeenPrivacyAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(teenPrivacyFormSchema, {
    enabled: formString(formData, 'enabled'),
    fromAge: formString(formData, 'fromAge'),
    domains: formStrings(formData, 'domains'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_policy_setting', {
    p_key: TEEN_PRIVACY_KEY,
    p_value: parsed.data,
  });
  if (error) return dbFail('saveTeenPrivacy failed', error);
  revalidatePath(PAGE);
  revalidatePath('/student/privacy');
  return ok({ message: 'حُفظت سياسة سرية المراهق.' });
}

/** إعداد البروتوكول: المسؤول وإبلاغ ولي الأمر التلقائي في الخطر الوشيك ومهلة المتابعة. */
export async function saveSafeguardingAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(safeguardingFormSchema, {
    officerId: formString(formData, 'officerId'),
    notifyGuardianOnRed: formString(formData, 'notifyGuardianOnRed'),
    escalationHours: formString(formData, 'escalationHours'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_safeguarding_setting', {
    p_value: parsed.data,
  });
  if (error) return dbFail('saveSafeguarding failed', error);
  revalidatePath(PAGE);
  revalidatePath('/admin/incidents');
  return ok({ message: 'حُفظ إعداد بروتوكول الإحالة.' });
}

/** تصنيف البلاغ وإحالته: القاعدة توثّق من قرّر ومتى وتراكم الملاحظات. */
export async function triageIncidentAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageIncidents');
  const parsed = parseInput(triageFormSchema, {
    incidentId: formString(formData, 'incidentId'),
    level: formString(formData, 'level'),
    note: formString(formData, 'note'),
    informGuardian: formString(formData, 'informGuardian') || 'false',
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('triage_incident', {
    p_incident: parsed.data.incidentId,
    p_level: parsed.data.level,
    p_note: parsed.data.note,
    p_inform_guardian: parsed.data.informGuardian,
  });
  if (error) return dbFail('triageIncident failed', error);
  revalidatePath('/admin/incidents');
  return ok({ message: 'حُفظ التصنيف والإحالة.' });
}
