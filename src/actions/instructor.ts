'use server';

import { revalidatePath } from 'next/cache';

import { requireRole } from '@/lib/auth/session';
import { cancelSwapSchema, swapRequestSchema } from '@/lib/curriculum/adaptation';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { buildSchedule } from '@/lib/instructor/availability';
import { CHARTER_VERSION } from '@/lib/instructor/charter';
import { profileRequestSchema } from '@/lib/instructor/profile';
import { sessionReportSchema } from '@/lib/instructor/schemas';
import {
  CLOUDINARY_FOLDERS,
  getCloudinaryConfig,
  isOurCloudinaryImage,
  type SignedUpload,
  signUpload,
} from '@/lib/integrations/cloudinary';
import { cancelSessionSchema } from '@/lib/quality/supervision';
import { type ActionState, fail, ok, type Result, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

/** تقرير الجلسة. دالة القاعدة تتحقق أن الجلسة له وأن موعدها مضى، وتمنح نقاط الحضور للطفل. */
export async function submitSessionReportAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = parseInput(sessionReportSchema, {
    sessionId: formOptional(formData, 'sessionId'),
    attendance: formOptional(formData, 'attendance'),
    participation: formOptional(formData, 'participation'),
    objectivesMet: formOptional(formData, 'objectivesMet'),
    summary: formOptional(formData, 'summary'),
    homeRecommendation: formOptional(formData, 'homeRecommendation'),
    adaptationNote: formOptional(formData, 'adaptationNote'),
  });
  if (!parsed.success) return parsed;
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
    ...(d.attendance === 'present' && d.adaptationNote
      ? { p_adaptation_note: d.adaptationNote }
      : {}),
  });
  if (error) return dbFail('submitSessionReport failed', error);

  revalidatePath('/instructor');
  return ok({ message: 'حُفظ التقرير وأُرسل لولي الأمر.' });
}

/** المدرب يوقّع ميثاق السلوك المهني بنسخته الحالية. القاعدة تتحقق أنه مدرب وأن النسخة حالية وتسجّل التاريخ. */
export async function acceptCharterAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  if (formString(formData, 'agree') !== 'on') {
    return fail('أقرّ بقراءة الميثاق والالتزام به قبل التوقيع.', 'agree');
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('accept_trainer_charter', { p_version: CHARTER_VERSION });
  if (error) return dbFail('acceptCharter failed', error);

  revalidatePath('/instructor/path');
  return ok({ message: 'سُجّل توقيعك على الميثاق. شكرًا لالتزامك.' });
}

/**
 * المدرب يلغي جلسته. بإخطار 24 ساعة فأكثر يُعدّ مبرَّرًا؛ ودونه يُقبل لكنه يُسجَّل غيابًا غير مبرَّر.
 * في الحالتين تُؤجَّل الجلسة وما بعدها فلا يخسر الطفل جلسة، وتُشعَر الأسرة.
 */
export async function cancelSessionByInstructorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = parseInput(cancelSessionSchema, {
    sessionId: formString(formData, 'sessionId'),
    reason: formString(formData, 'reason'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase.rpc('instructor_cancel_session', {
    p_session: parsed.data.sessionId,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFail('cancelSessionByInstructor failed', error);

  revalidatePath('/instructor');
  revalidatePath(`/instructor/sessions/${parsed.data.sessionId}`);
  return ok({
    message:
      data === 'late'
        ? 'أُلغيت الجلسة وأُجّلت مع ما بعدها وأُشعرت الأسرة. الإلغاء قبل أقل من 24 ساعة يُسجَّل غيابًا غير مبرَّر.'
        : 'أُلغيت الجلسة وأُجّلت مع ما بعدها وأُشعرت الأسرة. شكرًا لإخطارك المبكر.',
  });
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
  if (error) return dbFail('saveAvailability failed', error);
  if (data.length === 0) return fail('تعذّر حفظ أوقاتك. حدّث الصفحة وحاول مرة أخرى.');

  revalidatePath('/instructor/availability');
  return ok({
    message: built.schedule.length === 0 ? 'مُسحت أوقاتك المتاحة.' : 'حُفظت أوقاتك المتاحة.',
  });
}

/** المدرب يرسل ملفه العام للمراجعة. لا يظهر للزائر قبل اعتماد الإدارة، والاعتماد يستبدل المعتمد دفعة واحدة. */
export async function submitProfileRequestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = parseInput(profileRequestSchema, {
    bio: formString(formData, 'bio'),
    specialties: formString(formData, 'specialties'),
    yearsExperience: formString(formData, 'yearsExperience'),
    avatarUrl: formOptional(formData, 'avatarUrl'),
  });
  if (!parsed.success) return parsed;
  // الصورة يجب أن تكون مما رفعناه نحن في مجلد المدربين، لا رابطًا خارجيًا.
  if (parsed.data.avatarUrl) {
    const config = getCloudinaryConfig();
    if (
      !config ||
      !isOurCloudinaryImage(parsed.data.avatarUrl, config.cloudName, ['raed/trainers'])
    ) {
      return fail('الصورة غير صالحة. ارفعها من الزر.', 'avatarUrl');
    }
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const d = parsed.data;
  const { error } = await supabase.rpc('submit_profile_request', {
    p_bio: d.bio,
    p_specialties: d.specialties,
    p_years: d.yearsExperience,
    ...(d.avatarUrl ? { p_avatar_url: d.avatarUrl } : {}),
  });
  if (error) return dbFail('submitProfileRequest failed', error);

  revalidatePath('/instructor/profile');
  return ok({ message: 'أُرسل ملفك للمراجعة. ستصلك نتيجتها في الإشعارات.' });
}

/** توقيع رفع صورة المدرب الشخصية (مجلد raed/trainers فقط). للمدرب وحده. */
export async function signTrainerPhotoUploadAction(): Promise<Result<SignedUpload>> {
  await requireRole(['instructor']);
  const folder = CLOUDINARY_FOLDERS.find((f) => f === 'raed/trainers');
  if (!folder) return fail('مجلد الرفع غير مسموح.');
  const config = getCloudinaryConfig();
  if (!config) return fail('رفع الصور غير مهيأ بعد. تواصل مع الإدارة.');
  return ok(signUpload(folder, config));
}

/** المدرب يقترح استبدال جلسة أو تبديل موضعها ببديل من المنهج نفسه. القاعدة تتحقق من المحور والسقف والملكية وتُشعر المشرف. */
export async function requestSessionSwapAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = parseInput(swapRequestSchema, {
    sessionId: formString(formData, 'sessionId'),
    targetId: formString(formData, 'targetId'),
    reason: formString(formData, 'reason'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('request_session_swap', {
    p_session: parsed.data.sessionId,
    p_target: parsed.data.targetId,
    p_reason: parsed.data.reason,
  });
  if (error) return dbFail('requestSessionSwap failed', error);

  revalidatePath(`/instructor/sessions/${parsed.data.sessionId}`);
  return ok({ message: 'أُرسل اقتراحك لمشرف الجودة. ستصلك نتيجة المراجعة في الإشعارات.' });
}

/** المدرب يسحب اقتراحًا معلّقًا. */
export async function cancelSessionSwapAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireRole(['instructor']);
  const parsed = parseInput(cancelSwapSchema, { requestId: formString(formData, 'requestId') });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('cancel_session_swap', { p_request: parsed.data.requestId });
  if (error) return dbFail('cancelSessionSwap failed', error);

  revalidatePath('/instructor');
  return ok({ message: 'سُحب الاقتراح.' });
}
