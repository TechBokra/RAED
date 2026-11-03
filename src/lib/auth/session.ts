import 'server-only';
import { redirect } from 'next/navigation';
import { createServerSupabase } from '@/lib/supabase/server';
import { homePathForRole, type UserRole } from './roles';

export type CurrentProfile = {
  id: string;
  fullName: string;
  role: UserRole;
  suspended: boolean;
};

/**
 * المستخدم الحالي مع ملفه. `getUser()` يتحقق من الجلسة لدى Supabase (لا يكتفي بقراءة الكوكي)،
 * فهو الذي يُعتمد عليه في القرارات الأمنية. يرجع null إن لم يوجد مستخدم صالح.
 */
export async function getCurrentProfile(): Promise<CurrentProfile | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('id, full_name, role, suspended_at, archived_at')
    .eq('id', auth.user.id)
    .maybeSingle();
  if (!profile || profile.archived_at !== null) return null;
  return {
    id: profile.id,
    fullName: profile.full_name,
    role: profile.role,
    suspended: profile.suspended_at !== null,
  };
}

/** يوجّه غير المسجّلين لصفحة الدخول (مع العودة بعدها)، والموقوفين لصفحة مخصّصة. */
export async function requireUser(nextPath?: string): Promise<CurrentProfile> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : '/login');
  }
  if (profile.suspended) redirect('/login?reason=suspended');
  return profile;
}

/** يسمح بأدوار محددة فقط؛ غيرها يعود لصفحته الخاصة (لا نكشف أن الصفحة موجودة). */
export async function requireRole(allowed: readonly UserRole[]): Promise<CurrentProfile> {
  const profile = await requireUser();
  if (!allowed.includes(profile.role)) redirect(homePathForRole(profile.role));
  return profile;
}
