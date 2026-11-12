'use server';

import { revalidatePath } from 'next/cache';

import {
  accreditationSchema,
  assignInstructorSchema,
  instructorStatusSchema,
  promoteInstructorSchema,
  reviewProfileRequestSchema,
} from '@/lib/admin/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbFail, dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString, parseInput } from '@/lib/forms';
import { moduleSchema, trainerStepSchema } from '@/lib/instructor/pipeline';
import { log } from '@/lib/log';
import { invalidatePublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export async function promoteInstructorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(promoteInstructorSchema, {
    userId: formString(formData, 'userId'),
    displayName: formString(formData, 'displayName'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('promote_to_instructor', {
    p_user: parsed.data.userId,
    p_display_name: parsed.data.displayName,
  });
  if (error) {
    log.error('promoteInstructor failed', { code: error.code });
    return fail(
      error.code === '42501'
        ? 'تحتاج صلاحيتي إدارة المستخدمين والمدربين معًا.'
        : dbUserMessage(error),
    );
  }
  revalidatePath('/admin/instructors');
  revalidatePath('/admin/users');
  return ok({ message: 'أُضيف المدرب. اعتمده لمجالاته ثم فعّله.' });
}

export async function setInstructorStatusAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(instructorStatusSchema, {
    instructorId: formString(formData, 'instructorId'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('instructors')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.instructorId)
    .select('id');
  if (error) return dbFail('setInstructorStatus failed', error);
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذا المدرب.');
  revalidatePath('/admin/instructors');
  return ok({ message: 'حُدِّثت حالة المدرب.' });
}

/** اعتماد/سحب اعتماد مدرب لمجال × فئة عمرية. الشرط الذي تفرضه القاعدة عند تعيين المدرب لاشتراك. */
export async function setAccreditationAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const profile = await requirePermission('canManageInstructors');
  const parsed = parseInput(accreditationSchema, {
    instructorId: formString(formData, 'instructorId'),
    domain: formString(formData, 'domain'),
    ageBand: formString(formData, 'ageBand'),
    approve: formString(formData, 'approve'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.from('trainer_accreditations').upsert(
    {
      instructor_id: parsed.data.instructorId,
      domain: parsed.data.domain,
      age_band: parsed.data.ageBand,
      status: parsed.data.approve ? 'approved' : 'revoked',
      certified_by: profile.id,
      certified_at: new Date().toISOString(),
    },
    { onConflict: 'instructor_id,domain,age_band' },
  );
  if (error) return dbFail('setAccreditation failed', error);
  revalidatePath('/admin/instructors');
  return ok({ message: parsed.data.approve ? 'تم الاعتماد.' : 'سُحب الاعتماد.' });
}

export async function assignInstructorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageEnrollments');
  const parsed = parseInput(assignInstructorSchema, {
    enrollmentId: formString(formData, 'enrollmentId'),
    instructorId: formString(formData, 'instructorId'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('assign_instructor', {
    p_enrollment: parsed.data.enrollmentId,
    p_instructor: parsed.data.instructorId,
  });
  if (error) return dbFail('assignInstructor failed', error);
  revalidatePath('/admin/enrollments');
  return ok({ message: 'عُيّن المدرب وأُشعر هو وولي الأمر.' });
}

/** تسجيل نتيجة مرحلة من مسار اعتماد المدرب. الترتيب وحد النجاح والبوابة تفرضها القاعدة. */
export async function recordTrainerStepAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(trainerStepSchema, {
    instructorId: formString(formData, 'instructorId'),
    step: formString(formData, 'step'),
    status: formString(formData, 'status'),
    score: formOptional(formData, 'score'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const d = parsed.data;
  const { error } = await supabase.rpc('record_trainer_step', {
    p_instructor: d.instructorId,
    p_step: d.step,
    p_status: d.status,
    ...(d.score !== undefined ? { p_score: d.score } : {}),
    ...(d.note ? { p_note: d.note } : {}),
  });
  if (error) return dbFail('recordTrainerStep failed', error);
  revalidatePath('/admin/instructors');
  return ok({ message: 'سُجّلت النتيجة وأُشعر المدرب.' });
}

/** تسجيل إتمام المدرب وحدة حماية الطفل (أو التراجع). شرط لاجتياز التدريب المشترك مع توقيع الميثاق. */
export async function recordChildProtectionModuleAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(moduleSchema, {
    instructorId: formString(formData, 'instructorId'),
    done: formString(formData, 'done'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('record_child_protection_module', {
    p_instructor: parsed.data.instructorId,
    p_done: parsed.data.done === 'true',
  });
  if (error) return dbFail('recordChildProtectionModule failed', error);
  revalidatePath('/admin/instructors');
  return ok({
    message: parsed.data.done === 'true' ? 'سُجّل إتمام الوحدة.' : 'أُلغي تسجيل الوحدة.',
  });
}

/** مراجعة طلب ملف عام: اعتماد (يظهر للزائر فورًا إن كان المدرب مفعّلًا) أو رفض بسبب إلزامي. */
export async function reviewProfileRequestAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = parseInput(reviewProfileRequestSchema, {
    requestId: formString(formData, 'requestId'),
    decision: formString(formData, 'decision'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) return parsed;
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const approve = parsed.data.decision === 'approve';
  const { error } = await supabase.rpc('review_profile_request', {
    p_request: parsed.data.requestId,
    p_approve: approve,
    ...(parsed.data.note ? { p_feedback: parsed.data.note } : {}),
  });
  if (error) return dbFail('reviewProfileRequest failed', error);

  invalidatePublic(PUBLIC_TAGS.trainers);
  revalidatePath('/admin/instructors');
  revalidatePath('/trainers');
  return ok({
    message: approve ? 'اعتُمد الملف وأُشعر المدرب.' : 'رُفض الطلب وأُرسل السبب للمدرب.',
  });
}
