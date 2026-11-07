'use server';

import { revalidatePath } from 'next/cache';

import { requireRole } from '@/lib/auth/session';
import {
  CLOUDINARY_FOLDERS,
  getCloudinaryConfig,
  isOurCloudinaryImage,
  type SignedUpload,
  signUpload,
} from '@/lib/cloudinary';
import { dbFail } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { buildSchedule } from '@/lib/instructor/availability';
import { profileRequestSchema } from '@/lib/instructor/profile';
import { sessionReportSchema } from '@/lib/instructor/schemas';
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
  });
  if (error) return dbFail('submitSessionReport failed', error);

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
