import 'server-only';

import { getCurriculumBundle } from '@/lib/content/curriculum-bundle';
import { createServerSupabase } from '@/lib/supabase/server';

export type ProgramReadiness = {
  slug: string;
  name: string;
  ageBand: string;
  /** هل البرنامج موجود في القاعدة؟ */
  exists: boolean;
  isActive: boolean;
  /** جلسات الحزمة المرفقة (ما ينبغي أن يوجد). */
  bundleSessions: number;
  sessions: number;
  sessionsApproved: number;
  /** تحديات مرتبطة بجلسات البرنامج: كلها ومنشورة منها. */
  challenges: number;
  challengesPublished: number;
  plans: number;
  plansActive: number;
  bundlePlans: number;
};

/** حالة المحتوى لكل برنامج: ما في الحزمة مقابل ما في القاعدة. يرجع null إن فشلت القراءة. */
export async function getContentReadiness(): Promise<ProgramReadiness[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const head = { count: 'exact', head: true } as const;
  const bundle = getCurriculumBundle();

  const programsRes = await supabase
    .from('programs')
    .select('id, slug, name, age_band, is_active')
    .order('created_at', { ascending: true });
  if (programsRes.error) return null;
  const bySlug = new Map(programsRes.data.map((p) => [p.slug, p]));

  const out: ProgramReadiness[] = [];
  for (const b of bundle) {
    const row = bySlug.get(b.slug);
    if (!row) {
      out.push({
        slug: b.slug,
        name: b.name,
        ageBand: b.ageBand,
        exists: false,
        isActive: false,
        bundleSessions: b.sessions.length,
        sessions: 0,
        sessionsApproved: 0,
        challenges: 0,
        challengesPublished: 0,
        plans: 0,
        plansActive: 0,
        bundlePlans: b.plans.length,
      });
      continue;
    }

    const idsRes = await supabase.from('program_sessions').select('id').eq('program_id', row.id);
    if (idsRes.error) return null;
    const ids = idsRes.data.map((s) => s.id);

    const [approved, plans, plansActive, ch, chPub] = await Promise.all([
      supabase
        .from('program_sessions')
        .select('id', head)
        .eq('program_id', row.id)
        .eq('status', 'approved'),
      supabase.from('program_plans').select('id', head).eq('program_id', row.id),
      supabase
        .from('program_plans')
        .select('id', head)
        .eq('program_id', row.id)
        .eq('is_active', true),
      ids.length
        ? supabase.from('challenge_items').select('id', head).in('program_session_id', ids)
        : Promise.resolve({ count: 0, error: null }),
      ids.length
        ? supabase
            .from('challenge_items')
            .select('id', head)
            .in('program_session_id', ids)
            .eq('status', 'published')
        : Promise.resolve({ count: 0, error: null }),
    ]);
    if ([approved, plans, plansActive, ch, chPub].some((r) => r.error)) return null;

    out.push({
      slug: b.slug,
      name: row.name,
      ageBand: row.age_band,
      exists: true,
      isActive: row.is_active,
      bundleSessions: b.sessions.length,
      sessions: ids.length,
      sessionsApproved: approved.count ?? 0,
      challenges: ch.count ?? 0,
      challengesPublished: chPub.count ?? 0,
      plans: plans.count ?? 0,
      plansActive: plansActive.count ?? 0,
      bundlePlans: b.plans.length,
    });
  }
  return out;
}
