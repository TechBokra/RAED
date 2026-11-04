'use server';

import { revalidatePath } from 'next/cache';

import {
  accreditationSchema,
  assignInstructorSchema,
  instructorStatusSchema,
  promoteInstructorSchema,
} from '@/lib/admin/schemas';
import { firstIssue } from '@/lib/auth/schemas';
import { requirePermission } from '@/lib/auth/session';
import { dbUserMessage } from '@/lib/db-errors';
import { formOptional, formString } from '@/lib/forms';
import { trainerStepSchema } from '@/lib/instructor/pipeline';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export async function promoteInstructorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = promoteInstructorSchema.safeParse({
    userId: formString(formData, 'userId'),
    displayName: formString(formData, 'displayName'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('promote_to_instructor', {
    p_user: parsed.data.userId,
    p_display_name: parsed.data.displayName,
  });
  if (error) {
    console.error('promoteInstructor failed', { code: error.code });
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
  const parsed = instructorStatusSchema.safeParse({
    instructorId: formString(formData, 'instructorId'),
    status: formString(formData, 'status'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { data, error } = await supabase
    .from('instructors')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.instructorId)
    .select('id');
  if (error) {
    console.error('setInstructorStatus failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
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
  const parsed = accreditationSchema.safeParse({
    instructorId: formString(formData, 'instructorId'),
    domain: formString(formData, 'domain'),
    ageBand: formString(formData, 'ageBand'),
    approve: formString(formData, 'approve'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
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
  if (error) {
    console.error('setAccreditation failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/instructors');
  return ok({ message: parsed.data.approve ? 'تم الاعتماد.' : 'سُحب الاعتماد.' });
}

export async function assignInstructorAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageEnrollments');
  const parsed = assignInstructorSchema.safeParse({
    enrollmentId: formString(formData, 'enrollmentId'),
    instructorId: formString(formData, 'instructorId'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);

  const { error } = await supabase.rpc('assign_instructor', {
    p_enrollment: parsed.data.enrollmentId,
    p_instructor: parsed.data.instructorId,
  });
  if (error) {
    console.error('assignInstructor failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/enrollments');
  return ok({ message: 'عُيّن المدرب وأُشعر هو وولي الأمر.' });
}

/** تسجيل نتيجة مرحلة من مسار اعتماد المدرب. الترتيب وحد النجاح والبوابة تفرضها القاعدة. */
export async function recordTrainerStepAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requirePermission('canManageInstructors');
  const parsed = trainerStepSchema.safeParse({
    instructorId: formString(formData, 'instructorId'),
    step: formString(formData, 'step'),
    status: formString(formData, 'status'),
    score: formOptional(formData, 'score'),
    note: formOptional(formData, 'note'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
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
  if (error) {
    console.error('recordTrainerStep failed', { code: error.code });
    return fail(dbUserMessage(error));
  }
  revalidatePath('/admin/instructors');
  return ok({ message: 'سُجّلت النتيجة وأُشعر المدرب.' });
}
