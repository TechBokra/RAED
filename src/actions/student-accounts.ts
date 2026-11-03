'use server';

import { z } from 'zod';
import { ageBandFor, cairoToday } from '@/lib/age';
import { firstIssue } from '@/lib/auth/schemas';
import { requireRole } from '@/lib/auth/session';
import { generatePassword, generateUsername, studentEmail } from '@/lib/children/credentials';
import { UNEXPECTED_ERROR, fail, ok, type Result } from '@/lib/result';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

export type StudentCredentials = { username: string; password: string };
export type StudentAccountState = Result<StudentCredentials> | null;

const childIdSchema = z.object({ childId: z.uuid('ملف الابن غير صالح') });

/** حسابات الأطفال تتبع ولي الأمر حتى 12 سنة (قرار MVP رقم 4). بعدها سياسة مستقلة قيد القرار. */
const MAX_DEPENDENT_BANDS = ['6-9', '10-12'];

function str(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === 'string' ? v : '';
}

async function loadOwnChild(childId: string) {
  const supabase = await createServerSupabase();
  if (!supabase) return { error: 'الخدمة غير مهيأة بعد.' as const };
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
  _prev: StudentAccountState,
  formData: FormData,
): Promise<StudentAccountState> {
  const profile = await requireRole(['guardian']);
  const parsed = childIdSchema.safeParse({ childId: str(formData, 'childId') });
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

  const password = generatePassword();
  let created: { id: string; username: string } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    const username = generateUsername();
    const { data, error } = await admin.auth.admin.createUser({
      email: studentEmail(username),
      password,
      email_confirm: true,
      user_metadata: { full_name: child.full_name },
    });
    if (data.user) created = { id: data.user.id, username };
    else if (error && error.status !== 422) {
      console.error('createStudentUser failed', { status: error.status });
      return fail(UNEXPECTED_ERROR);
    }
  }
  if (!created) return fail(UNEXPECTED_ERROR);

  const rollback = async () => {
    await admin.auth.admin.deleteUser(created.id);
  };

  const roleRes = await admin
    .from('user_profiles')
    .update({ role: 'student' })
    .eq('id', created.id);
  if (roleRes.error) {
    console.error('promote student failed', { code: roleRes.error.code });
    await rollback();
    return fail(UNEXPECTED_ERROR);
  }
  const linkRes = await admin
    .from('child_profiles')
    .update({ account_profile_id: created.id })
    .eq('id', child.id)
    .eq('guardian_id', profile.id);
  if (linkRes.error) {
    console.error('link student failed', { code: linkRes.error.code });
    await rollback();
    return fail(UNEXPECTED_ERROR);
  }

  // بلا اسم الطفل في السجل: المعرّف يكفي.
  await admin.from('audit_logs').insert({
    actor_id: profile.id,
    action: 'create_student_account',
    entity: 'child_profiles',
    entity_id: child.id,
    details: {},
  });

  return ok({ username: created.username, password });
}

/** إعادة تعيين سر الطفل: سر جديد يظهر مرة واحدة. */
export async function resetStudentPasswordAction(
  _prev: StudentAccountState,
  formData: FormData,
): Promise<StudentAccountState> {
  const profile = await requireRole(['guardian']);
  const parsed = childIdSchema.safeParse({ childId: str(formData, 'childId') });
  if (!parsed.success) return fail(firstIssue(parsed.error).message);

  const loaded = await loadOwnChild(parsed.data.childId);
  if (!loaded.child) return fail(loaded.error ?? UNEXPECTED_ERROR);
  const accountId = loaded.child.account_profile_id;
  if (!accountId) return fail('لا حساب دخول لهذا الابن بعد.');

  const admin = createAdminSupabase();
  if (!admin) return fail('الخدمة غير مفعّلة بعد. تواصل مع الدعم.');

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
