import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import type { UserRole } from '@/lib/auth/roles';

export type AdminUserRow = {
  id: string;
  fullName: string;
  role: UserRole;
  createdAt: string;
  suspended: boolean;
};

export async function getAdminUsers(limit = 200): Promise<AdminUserRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, full_name, role, created_at, suspended_at')
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;
  return data.map((u) => ({
    id: u.id,
    fullName: u.full_name,
    role: u.role,
    createdAt: u.created_at,
    suspended: u.suspended_at !== null,
  }));
}
