'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { isSuperAdminUser, requirePermission } from '@/lib/auth/session';
import { dbFail } from '@/lib/db-errors';
import { formString, parseInput } from '@/lib/forms';
import { deleteRecording, getRecordingLink, listRecordings } from '@/lib/integrations/daily-client';
import { purgeRecordings } from '@/lib/jobs/purge-recordings';
import { RECORDING_KEY, recordingFormSchema, sessionIdFromRoom } from '@/lib/recording/policy';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

const PAGE = '/admin/recordings';

/** إعداد تسجيل الجلسات (مفتوح/مغلق ومدة الحفظ). القاعدة تتحقق من الصلاحية والقيم وتسجّل في التدقيق. */
export async function saveRecordingSettingsAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageSettings');
  const parsed = parseInput(recordingFormSchema, {
    enabled: formString(formData, 'enabled'),
    retentionDays: formString(formData, 'retentionDays'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('admin_set_policy_setting', {
    p_key: RECORDING_KEY,
    p_value: parsed.data,
  });
  if (error) return dbFail('saveRecordingSettings failed', error);
  revalidatePath(PAGE);
  return ok({ message: 'حُفظت سياسة تسجيل الجلسات.' });
}

/**
 * يتحقق أن التسجيل موجود فعلًا في حسابنا وأنه لغرفة جلسة من رائد.
 * لا نثق في رقم/غرفة قادمين من النموذج: نعيد قراءة القائمة من Daily.
 */
async function ownRecording(recordingId: string) {
  const list = await listRecordings(500);
  if (!list) return null;
  const r = list.find((x) => x.id === recordingId);
  if (!r) return null;
  const sessionId = sessionIdFromRoom(r.roomName);
  return sessionId ? { id: r.id, sessionId } : null;
}

/** مشاهدة تسجيل: تُسجَّل المشاهدة في التدقيق أولًا (لا مشاهدة بلا أثر)، ثم يُفتح رابط مؤقت لساعة. */
export async function openRecordingAction(formData: FormData): Promise<void> {
  await requirePermission('canManageIncidents');
  const recordingId = formString(formData, 'recordingId');
  const rec = recordingId ? await ownRecording(recordingId) : null;
  if (!rec) redirect(`${PAGE}?e=missing`);
  const supabase = await createServerSupabase();
  if (!supabase) redirect(`${PAGE}?e=failed`);
  const { error } = await supabase.rpc('audit_recording_event', {
    p_action: 'recording_opened',
    p_session: rec.sessionId,
    p_recording: rec.id,
  });
  if (error) redirect(`${PAGE}?e=failed`);
  const url = await getRecordingLink(rec.id);
  if (!url) redirect(`${PAGE}?e=failed`);
  redirect(url);
}

/** حذف تسجيل يدويًا: مدير النظام وحده (هو الأثر الوحيد لما جرى في الجلسة)، ويُدوَّن قبل الحذف. */
export async function deleteRecordingAction(formData: FormData): Promise<void> {
  await requirePermission('canManageIncidents');
  if (!(await isSuperAdminUser())) redirect(`${PAGE}?e=forbidden`);
  const recordingId = formString(formData, 'recordingId');
  const rec = recordingId ? await ownRecording(recordingId) : null;
  if (!rec) redirect(`${PAGE}?e=missing`);
  const supabase = await createServerSupabase();
  if (!supabase) redirect(`${PAGE}?e=failed`);
  const { error } = await supabase.rpc('audit_recording_event', {
    p_action: 'recording_deleted',
    p_session: rec.sessionId,
    p_recording: rec.id,
  });
  if (error) redirect(`${PAGE}?e=failed`);
  if (!(await deleteRecording(rec.id))) redirect(`${PAGE}?e=failed`);
  revalidatePath(PAGE);
  redirect(`${PAGE}?d=1`);
}

/** تشغيل حذف المنتهي الآن بدل انتظار المهمة اليومية (نفس الدالة بالضبط). مدير النظام وحده. */
export async function purgeNowAction(): Promise<void> {
  const profile = await requirePermission('canManageIncidents');
  if (!(await isSuperAdminUser())) redirect(`${PAGE}?e=forbidden`);
  const result = await purgeRecordings(profile.id);
  revalidatePath(PAGE);
  redirect(result.ok ? `${PAGE}?p=${result.deleted}` : `${PAGE}?e=failed`);
}
