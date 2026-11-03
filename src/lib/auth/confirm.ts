import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

import { homePathForRole, safeNextPath } from './roles';

/**
 * يبدّل رمز التأكيد القادم من رابط البريد بجلسة، ويرجع المسار الذي يُوجَّه إليه المستخدم.
 * يرجع null عند الفشل (رمز منتهٍ/مكرر/خدمة غير مهيأة).
 */
export async function exchangeConfirmationCode(
  code: string | null,
  next: string | null,
): Promise<string | null> {
  if (!code) return null;
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return null;

  let fallback = '/';
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('id', data.user.id)
      .maybeSingle();
    if (profile) fallback = homePathForRole(profile.role);
  }
  return safeNextPath(next, fallback);
}
