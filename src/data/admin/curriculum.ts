import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type ContentDomain = Database['public']['Enums']['content_domain'];

export type CurriculumSessionRow = {
  id: string;
  position: number;
  domain: ContentDomain;
  title: string;
  status: 'draft' | 'approved';
};

export type CurriculumSessionDetail = CurriculumSessionRow & {
  mainGoal: string;
  subGoals: string[];
  coreActivity: string | null;
  appliedChallenge: string | null;
  approvedAt: string | null;
};

export type PlanRow = {
  id: string;
  name: string;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
  isActive: boolean;
  approvedInRange: number;
};

export type ProgramOption = { slug: string; name: string; ageBand: string };

export type CurriculumOverview = {
  programId: string;
  programName: string;
  programSlug: string;
  programs: ProgramOption[];
  sessions: CurriculumSessionRow[];
  plans: PlanRow[];
};

function asStatus(value: string): 'draft' | 'approved' {
  return value === 'approved' ? 'approved' : 'draft';
}

/**
 * المنهج والخطط لبرنامج واحد: المطلوب بالـslug، وإلا أول برنامج (الأقدم).
 * يرجع null عند فشل القراءة أو غياب البرامج.
 */
export async function getCurriculumOverview(slug?: string): Promise<CurriculumOverview | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: all, error: pErr } = await supabase
    .from('programs')
    .select('id, slug, name, age_band')
    .order('created_at', { ascending: true });
  if (pErr || all.length === 0) return null;
  const program = all.find((p) => p.slug === slug) ?? all[0];
  if (!program) return null;

  const [sessionsRes, plansRes] = await Promise.all([
    supabase
      .from('program_sessions')
      .select('id, position, domain, title, status')
      .eq('program_id', program.id)
      .order('position', { ascending: true }),
    supabase
      .from('program_plans')
      .select('id, name, sessions_count, duration_months, price_total, is_active')
      .eq('program_id', program.id)
      .order('sessions_count', { ascending: true }),
  ]);
  if (sessionsRes.error || plansRes.error) return null;

  const sessions: CurriculumSessionRow[] = sessionsRes.data.map((s) => ({
    id: s.id,
    position: s.position,
    domain: s.domain,
    title: s.title,
    status: asStatus(s.status),
  }));

  const plans: PlanRow[] = plansRes.data.map((p) => ({
    id: p.id,
    name: p.name,
    sessionsCount: p.sessions_count,
    durationMonths: p.duration_months,
    priceTotal: Number(p.price_total),
    isActive: p.is_active,
    approvedInRange: sessions.filter(
      (s) => s.status === 'approved' && s.position <= p.sessions_count,
    ).length,
  }));

  return {
    programId: program.id,
    programName: program.name,
    programSlug: program.slug,
    programs: all.map((p) => ({ slug: p.slug, name: p.name, ageBand: p.age_band })),
    sessions,
    plans,
  };
}

export async function getCurriculumSession(id: string): Promise<CurriculumSessionDetail | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('program_sessions')
    .select(
      'id, position, domain, title, status, main_goal, sub_goals, core_activity, applied_challenge, approved_at',
    )
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: data.id,
    position: data.position,
    domain: data.domain,
    title: data.title,
    status: asStatus(data.status),
    mainGoal: data.main_goal,
    subGoals: Array.isArray(data.sub_goals)
      ? data.sub_goals.filter((g): g is string => typeof g === 'string')
      : [],
    coreActivity: data.core_activity,
    appliedChallenge: data.applied_challenge,
    approvedAt: data.approved_at,
  };
}
