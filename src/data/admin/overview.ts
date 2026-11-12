import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type AdminOverview = {
  guardians: number;
  children: number;
  enrollmentsByStatus: Record<string, number>;
  sessionsApproved: number;
  sessionsTotal: number;
  plansActive: number;
  plansTotal: number;
};

const STATUSES = [
  'pending_payment',
  'awaiting_verification',
  'active',
  'paused',
  'completed',
  'cancelled',
] as const;

/** أرقام حقيقية فقط. يرجع null لو فشل أي استعلام (لا نعرض أرقامًا ناقصة كأنها كاملة). */
export async function getAdminOverview(): Promise<AdminOverview | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const head = { count: 'exact', head: true } as const;
  const [guardians, children, sessionsTotal, sessionsApproved, plansTotal, plansActive, ...enr] =
    await Promise.all([
      supabase.from('user_profiles').select('id', head).eq('role', 'guardian'),
      supabase.from('child_profiles').select('id', head).is('archived_at', null),
      supabase.from('program_sessions').select('id', head),
      supabase.from('program_sessions').select('id', head).eq('status', 'approved'),
      supabase.from('program_plans').select('id', head),
      supabase.from('program_plans').select('id', head).eq('is_active', true),
      ...STATUSES.map((s) => supabase.from('enrollments').select('id', head).eq('status', s)),
    ]);

  const all = [
    guardians,
    children,
    sessionsTotal,
    sessionsApproved,
    plansTotal,
    plansActive,
    ...enr,
  ];
  if (all.some((r) => r.error)) return null;

  return {
    guardians: guardians.count ?? 0,
    children: children.count ?? 0,
    enrollmentsByStatus: Object.fromEntries(STATUSES.map((s, i) => [s, enr[i]?.count ?? 0])),
    sessionsApproved: sessionsApproved.count ?? 0,
    sessionsTotal: sessionsTotal.count ?? 0,
    plansActive: plansActive.count ?? 0,
    plansTotal: plansTotal.count ?? 0,
  };
}
