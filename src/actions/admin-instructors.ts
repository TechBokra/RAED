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
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createServerSupabase } from '@/lib/supabase/server';

export type InstructorAdminState = Result<{ message: string }> | null;

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

function dbMessage(error: { code?: string; message: string }): string {
  return error.code === '23514' ? error.message : UNEXPECTED_ERROR;
}

export async function promoteInstructorAction(
  _prev: InstructorAdminState,
  formData: FormData,
): Promise<InstructorAdminState> {
  await requirePermission('canManageInstructors');
  const parsed = promoteInstructorSchema.safeParse({
    userId: str(formData, 'userId'),
    displayName: str(formData, 'displayName'),
  });
  if (!parsed.success) {
    const { message, field } = firstIssue(parsed.error);
    return fail(message, field);
  }
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.rpc('promote_to_instructor', {
    p_user: parsed.data.userId,
    p_display_name: parsed.data.displayName,
  });
  if (error) {
    console.error('promoteInstructor failed', { code: error.code });
    return fail(
      error.code === '42501' ? 'تحتاج صلاحيتي إدارة المستخدمين والمدربين معًا.' : dbMessage(error),
    );
  }
  revalidatePath('/admin/instructors');
  revalidatePath('/admin/users');
  return ok({ message: 'أُضيف المدرب. اعتمده لمجالاته ثم فعّله.' });
}

export async function setInstructorStatusAction(
  _prev: InstructorAdminState,
  formData: FormData,
): Promise<InstructorAdminState> {
  await requirePermission('canManageInstructors');
  const parsed = instructorStatusSchema.safeParse({
    instructorId: str(formData, 'instructorId'),
    status: str(formData, 'status'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { data, error } = await supabase
    .from('instructors')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.instructorId)
    .select('id');
  if (error) {
    console.error('setInstructorStatus failed', { code: error.code });
    return fail(dbMessage(error));
  }
  if (data.length === 0) return fail('لا تملك صلاحية تعديل هذا المدرب.');
  revalidatePath('/admin/instructors');
  return ok({ message: 'حُدِّثت حالة المدرب.' });
}

/** اعتماد/سحب اعتماد مدرب لمجال × فئة عمرية. الشرط الذي تفرضه القاعدة عند تعيين المدرب لاشتراك. */
export async function setAccreditationAction(
  _prev: InstructorAdminState,
  formData: FormData,
): Promise<InstructorAdminState> {
  const profile = await requirePermission('canManageInstructors');
  const parsed = accreditationSchema.safeParse({
    instructorId: str(formData, 'instructorId'),
    domain: str(formData, 'domain'),
    ageBand: str(formData, 'ageBand'),
    approve: str(formData, 'approve'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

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
    return fail(dbMessage(error));
  }
  revalidatePath('/admin/instructors');
  return ok({ message: parsed.data.approve ? 'تم الاعتماد.' : 'سُحب الاعتماد.' });
}

export async function assignInstructorAction(
  _prev: InstructorAdminState,
  formData: FormData,
): Promise<InstructorAdminState> {
  await requirePermission('canManageEnrollments');
  const parsed = assignInstructorSchema.safeParse({
    enrollmentId: str(formData, 'enrollmentId'),
    instructorId: str(formData, 'instructorId'),
  });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);
  const supabase = await createServerSupabase();
  if (!supabase) return fail('الخدمة غير مهيأة بعد.');

  const { error } = await supabase.rpc('assign_instructor', {
    p_enrollment: parsed.data.enrollmentId,
    p_instructor: parsed.data.instructorId,
  });
  if (error) {
    console.error('assignInstructor failed', { code: error.code });
    return fail(dbMessage(error));
  }
  revalidatePath('/admin/enrollments');
  return ok({ message: 'عُيّن المدرب وأُشعر هو وولي الأمر.' });
}
