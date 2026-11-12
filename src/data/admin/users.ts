import 'server-only';

import type { UserRole } from '@/lib/auth/roles';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminUserRow = {
  id: string;
  fullName: string;
  /** البريد (أو اسم الدخول للطالب). يحتاج مفتاح الخادم؛ بدونه يكون null. */
  email: string | null;
  role: UserRole;
  adminRoleId: string | null;
  adminRoleName: string | null;
  createdAt: string;
  suspended: boolean;
};

export type AdminRoleRow = { id: string; name: string; permissions: string[] };

export type AdminUsersData = {
  users: AdminUserRow[];
  adminRoles: AdminRoleRow[];
  emailsAvailable: boolean;
};

export async function getAdminRoles(): Promise<AdminRoleRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('admin_roles')
    .select('id, name, permissions')
    .order('created_at');
  if (error) return null;
  return data.map((r) => ({ id: r.id, name: r.name, permissions: r.permissions }));
}

export async function getAdminUsers(limit = 300): Promise<AdminUsersData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [usersRes, roles] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('id, full_name, role, admin_role_id, created_at, suspended_at')
      .is('archived_at', null)
      .order('created_at', { ascending: false })
      .limit(limit),
    getAdminRoles(),
  ]);
  if (usersRes.error || !roles) return null;

  // البريد في auth.users: لا يُقرأ إلا بمفتاح الخادم (بعد أن تحقق الصفحة من صلاحية المستخدم).
  const emails = new Map<string, string>();
  const admin = createAdminSupabase();
  if (admin) {
    const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
    data?.users.forEach((u) => {
      if (u.email) emails.set(u.id, u.email);
    });
  }
  const roleName = new Map(roles.map((r) => [r.id, r.name]));

  return {
    users: usersRes.data.map((u) => {
      const email = emails.get(u.id) ?? null;
      return {
        id: u.id,
        fullName: u.full_name,
        email: email && u.role === 'student' ? (email.split('@')[0] ?? email) : email,
        role: u.role,
        adminRoleId: u.admin_role_id,
        adminRoleName: u.admin_role_id ? (roleName.get(u.admin_role_id) ?? null) : null,
        createdAt: u.created_at,
        suspended: u.suspended_at !== null,
      };
    }),
    adminRoles: roles,
    emailsAvailable: admin !== null,
  };
}

export type AdminChildRow = {
  id: string;
  fullName: string;
  guardianName: string;
  birthDate: string;
  hasAccount: boolean;
};

export async function getAdminChildren(): Promise<{
  children: AdminChildRow[];
  guardians: Array<{ id: string; fullName: string }>;
} | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [childrenRes, guardiansRes] = await Promise.all([
    supabase
      .from('child_profiles')
      .select(
        'id, full_name, birth_date, account_profile_id, guardian:user_profiles!child_profiles_guardian_id_fkey(full_name)',
      )
      .is('archived_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('user_profiles')
      .select('id, full_name')
      .eq('role', 'guardian')
      .is('archived_at', null)
      .order('full_name'),
  ]);
  if (childrenRes.error || guardiansRes.error) return null;
  return {
    children: childrenRes.data.map((c) => ({
      id: c.id,
      fullName: c.full_name,
      guardianName: c.guardian?.full_name ?? '',
      birthDate: c.birth_date,
      hasAccount: c.account_profile_id !== null,
    })),
    guardians: guardiansRes.data.map((g) => ({ id: g.id, fullName: g.full_name })),
  };
}
