import 'server-only';

import { redirect } from 'next/navigation';
import { cache } from 'react';

import { createServerSupabase } from '@/lib/supabase/server';

import { type AdminPermission, homePathForRole, type UserRole } from './roles';

export type CurrentProfile = {
  id: string;
  fullName: string;
  role: UserRole;
  suspended: boolean;
};

/**
 * المستخدم الحالي مع ملفه. `getUser()` يتحقق من الجلسة لدى Supabase (لا يكتفي بقراءة الكوكي)،
 * فهو الذي يُعتمد عليه في القرارات الأمنية. يرجع null إن لم يوجد مستخدم صالح.
 *
 * أداء: مغلَّفة بـ`cache` فتُنفَّذ مرة واحدة لكل طلب مهما تكرر استدعاؤها (التخطيط + الصفحة + المكوّنات)،
 * بدل رحلة شبكة إلى Supabase Auth وأخرى لجدول الملفات عند كل استدعاء. النتيجة لا تتجاوز عمر الطلب الواحد.
 */
export const getCurrentProfile = cache(async (): Promise<CurrentProfile | null> => {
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
});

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

/**
 * حساب يتصرف كولي أمر: ولي أمر، أو «مستخدم» بدأ مسارًا مستقلًا (18 فأكثر: ملفه تحت إدارته هو).
 * «المستخدم» غير المستقل يعود لصفحته (كود الربط أو لوحة الطالب). الفرض الحقيقي في القاعدة (acts_as_guardian_role).
 */
export async function requireGuardianAccount(): Promise<CurrentProfile> {
  const profile = await requireRole(['guardian', 'member']);
  if (profile.role === 'guardian') return profile;
  const supabase = await createServerSupabase();
  if (!supabase) redirect('/member');
  const { data } = await supabase
    .from('child_profiles')
    .select('guardian_id, account_profile_id')
    .is('archived_at', null)
    .maybeSingle();
  if (!data || data.guardian_id !== data.account_profile_id) redirect('/member');
  return profile;
}

/**
 * إداري يملك صلاحية محددة. السؤال يُطرح على القاعدة (`has_permission`) فهي مصدر الحقيقة،
 * وليس على الدور فقط: المدير العام يملك الكل، والمشرف يملك ما في دوره الإداري.
 * من لا يملكها يعود للوحة الإدارة الرئيسية.
 */
export async function requirePermission(permission: AdminPermission): Promise<CurrentProfile> {
  const profile = await requireRole(['general_supervisor', 'super_admin']);
  const supabase = await createServerSupabase();
  if (!supabase) redirect('/admin');
  const { data } = await supabase.rpc('has_permission', { perm: permission });
  if (data !== true) redirect('/admin');
  return profile;
}

/** هل يملك الإداري الحالي الصلاحية؟ (للعرض فقط؛ الفرض الحقيقي في القاعدة وفي `requirePermission`). */
export async function hasPermission(permission: AdminPermission): Promise<boolean> {
  const supabase = await createServerSupabase();
  if (!supabase) return false;
  const { data } = await supabase.rpc('has_permission', { perm: permission });
  return data === true;
}

/** هل المستخدم الحالي مدير عام؟ (لقرارات لا يملكها غيره: منح أدوار إدارية). */
export async function isSuperAdminUser(): Promise<boolean> {
  const supabase = await createServerSupabase();
  if (!supabase) return false;
  const { data } = await supabase.rpc('is_super_admin');
  return data === true;
}
