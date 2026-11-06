import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';

import { generatePassword, generateUsername, studentEmail } from '@/lib/children/credentials';
import { log } from '@/lib/log';
import { fail, ok, type Result, UNEXPECTED_ERROR } from '@/lib/result';
import type { Database } from '@/types/supabase';

type Admin = SupabaseClient<Database>;

/**
 * إنشاء حساب دخول لطفل (اسم دخول + سر). يُستدعى من ولي الأمر (بعد التحقق من ملكيته للطفل)
 * ومن الإدارة (بصلاحية canManageUsers). يتراجع كاملًا عند أي فشل.
 */
export async function provisionStudentAccount(
  admin: Admin,
  child: { id: string; fullName: string; guardianId: string },
): Promise<Result<{ username: string; password: string }>> {
  const password = generatePassword();
  let created: { id: string; username: string } | null = null;
  for (let attempt = 0; attempt < 5 && !created; attempt += 1) {
    const username = generateUsername();
    const { data, error } = await admin.auth.admin.createUser({
      email: studentEmail(username),
      password,
      email_confirm: true,
      user_metadata: { full_name: child.fullName },
    });
    if (data.user) created = { id: data.user.id, username };
    else if (error && error.status !== 422) {
      log.error('createStudentUser failed', { status: error.status });
      return fail(UNEXPECTED_ERROR);
    }
  }
  if (!created) return fail(UNEXPECTED_ERROR);
  const userId = created.id;

  const rollback = async () => {
    await admin.auth.admin.deleteUser(userId);
  };

  const roleRes = await admin.from('user_profiles').update({ role: 'student' }).eq('id', userId);
  if (roleRes.error) {
    log.error('promote student failed', { code: roleRes.error.code });
    await rollback();
    return fail(UNEXPECTED_ERROR);
  }
  const linkRes = await admin
    .from('child_profiles')
    .update({ account_profile_id: userId })
    .eq('id', child.id)
    .eq('guardian_id', child.guardianId)
    .is('account_profile_id', null)
    .select('id');
  if (linkRes.error || linkRes.data.length === 0) {
    log.error('link student failed', { code: linkRes.error?.code });
    await rollback();
    return fail(UNEXPECTED_ERROR);
  }
  return ok({ username: created.username, password });
}
