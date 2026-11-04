'use server';

import { z } from 'zod';

import { provisionStudentAccount } from '@/lib/admin/provision';
import { ageBandFor } from '@/lib/age';
import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import { cairoToday } from '@/lib/cairo-time';
import { generatePassword } from '@/lib/children/credentials';
import { formString } from '@/lib/forms';
import { type ActionState, fail, ok, SERVICE_UNAVAILABLE, UNEXPECTED_ERROR } from '@/lib/result';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

export type StudentCredentials = { username: string; password: string };

const childIdSchema = z.object({ childId: z.uuid('ملف الابن غير صالح') });

/** حسابات الأطفال تتبع ولي الأمر حتى 12 سنة (قرار MVP رقم 4). بعدها سياسة مستقلة قيد القرار. */
const MAX_DEPENDENT_BANDS = ['6-9', '10-12'];

async function loadOwnChild(childId: string) {
  const supabase = await createServerSupabase();
  if (!supabase) return { error: SERVICE_UNAVAILABLE };
  const { data: child, error } = await supabase
    .from('child_profiles')
    .select('id, full_name, birth_date, account_profile_id, archived_at')
    .eq('id', childId)
    .maybeSingle();
  if (error || !child || child.archived_at !== null)
    return { error: 'ملف الابن غير موجود.' as const };
  return { child };
}

/**
 * إنشاء حساب دخول للطفل: اسم دخول وسر يولّدهما الخادم ويظهران لولي الأمر مرة واحدة فقط.
 * الدور يُرقّى إلى student من الخادم (لا من المتصفح)، ويُربط بملف الطفل بعد التحقق من الملكية.
 */
export async function createStudentAccountAction(
  _prev: ActionState<StudentCredentials>,
  formData: FormData,
): Promise<ActionState<StudentCredentials>> {
  const profile = await requireRole(['guardian']);
  const parsed = childIdSchema.safeParse({ childId: formString(formData, 'childId') });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const loaded = await loadOwnChild(parsed.data.childId);
  if (!loaded.child) return fail(loaded.error ?? UNEXPECTED_ERROR);
  const { child } = loaded;

  if (child.account_profile_id) return fail('لهذا الابن حساب دخول بالفعل.');
  const band = ageBandFor(child.birth_date, cairoToday());
  if (!band || !MAX_DEPENDENT_BANDS.includes(band)) {
    return fail('حسابات هذه الفئة العمرية لها سياسة خاصة لم تُفعَّل بعد.');
  }

  const admin = createAdminSupabase();
  if (!admin) return fail('إنشاء حسابات الأطفال غير مفعّل بعد. تواصل مع الدعم.');

  const result = await provisionStudentAccount(admin, {
    id: child.id,
    fullName: child.full_name,
    guardianId: profile.id,
  });
  if (!result.success) return result;

  // بلا اسم الطفل في السجل: المعرّف يكفي.
  await admin.from('audit_logs').insert({
    actor_id: profile.id,
    action: 'create_student_account',
    entity: 'child_profiles',
    entity_id: child.id,
    details: {},
  });

  return result;
}

/** إعادة تعيين سر الطفل: سر جديد يظهر مرة واحدة. */
export async function resetStudentPasswordAction(
  _prev: ActionState<StudentCredentials>,
  formData: FormData,
): Promise<ActionState<StudentCredentials>> {
  const profile = await requireRole(['guardian']);
  const parsed = childIdSchema.safeParse({ childId: formString(formData, 'childId') });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const loaded = await loadOwnChild(parsed.data.childId);
  if (!loaded.child) return fail(loaded.error ?? UNEXPECTED_ERROR);
  const accountId = loaded.child.account_profile_id;
  if (!accountId) return fail('لا حساب دخول لهذا الابن بعد.');

  const admin = createAdminSupabase();
  if (!admin) return fail('الخدمة غير مفعّلة بعد. تواصل مع الدعم.');

  // حساب سجّله الابن بنفسه (مستخدم) ببريده: لا يُعاد تعيين سره من ولي الأمر، يستعيده بنفسه.
  const { data: account } = await admin
    .from('user_profiles')
    .select('role')
    .eq('id', accountId)
    .maybeSingle();
  if (account?.role !== 'student') {
    return fail('هذا الحساب سجّله ابنك بنفسه. يستعيد كلمة المرور من «نسيت كلمة المرور».');
  }

  const password = generatePassword();
  const { data, error } = await admin.auth.admin.updateUserById(accountId, { password });
  const email = data.user?.email;
  if (error || !email) {
    console.error('resetStudentPassword failed', { status: error?.status });
    return fail(UNEXPECTED_ERROR);
  }

  await admin.from('audit_logs').insert({
    actor_id: profile.id,
    action: 'reset_student_password',
    entity: 'child_profiles',
    entity_id: loaded.child.id,
    details: {},
  });

  return ok({ username: email.split('@')[0] ?? '', password });
}
