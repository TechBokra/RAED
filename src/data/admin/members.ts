import 'server-only';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminMember = {
  id: string;
  fullName: string;
  age: number | null;
  createdAt: string;
  suspended: boolean;
  /** none = لم يُربط بعد · guardian = مرتبط بولي أمر · independent = مسار مستقل (راشد). */
  status: 'none' | 'guardian' | 'independent';
  guardianName: string | null;
};

/** حسابات «مستخدم» وحالة ربطها. القراءة بعميل الإدارة المخوَّلة (RLS). null = تعذّر التحميل. */
export async function getAdminMembers(): Promise<AdminMember[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: members, error } = await supabase
    .from('user_profiles')
    .select('id, full_name, birth_date, created_at, suspended_at')
    .eq('role', 'member')
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    log.error('getAdminMembers failed', { code: error.code });
    return null;
  }
  if (members.length === 0) return [];

  const { data: children, error: childError } = await supabase
    .from('child_profiles')
    .select(
      'account_profile_id, guardian_id, guardian:user_profiles!child_profiles_guardian_id_fkey(full_name)',
    )
    .in(
      'account_profile_id',
      members.map((m) => m.id),
    )
    .is('archived_at', null);
  if (childError) {
    log.error('getAdminMembers children failed', { code: childError.code });
    return null;
  }
  const byAccount = new Map(children.map((c) => [c.account_profile_id, c]));

  const today = cairoToday();
  return members.map((m) => {
    const c = byAccount.get(m.id);
    const independent = c ? c.guardian_id === c.account_profile_id : false;
    return {
      id: m.id,
      fullName: m.full_name,
      age: m.birth_date ? ageInYears(m.birth_date, today) : null,
      createdAt: m.created_at,
      suspended: m.suspended_at !== null,
      status: !c ? 'none' : independent ? 'independent' : 'guardian',
      guardianName: c && !independent ? (c.guardian?.full_name ?? null) : null,
    };
  });
}
