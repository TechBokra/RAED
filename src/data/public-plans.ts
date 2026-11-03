import 'server-only';

import type { AgeBand } from '@/lib/age';
import { createServerSupabase } from '@/lib/supabase/server';

export type PublicPlan = {
  id: string;
  name: string;
  programName: string;
  ageBand: AgeBand | null;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
};

/**
 * الخطط المفعّلة للزوار (قراءة عامة تسمح بها RLS للخطط والبرامج المفعّلة فقط).
 * null = تعذّر التحميل (لا نعرض «لا خطط» كأنها حقيقة عند الخطأ).
 */
export async function getPublicPlans(): Promise<PublicPlan[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('program_plans')
    .select(
      'id, name, sessions_count, duration_months, price_total, programs!inner(name, age_band, is_active)',
    )
    .eq('is_active', true)
    .eq('programs.is_active', true)
    .order('sessions_count', { ascending: true });
  if (error) return null;

  return data.map((p) => ({
    id: p.id,
    name: p.name,
    programName: p.programs?.name ?? '',
    ageBand: p.programs?.age_band ?? null,
    sessionsCount: p.sessions_count,
    durationMonths: p.duration_months,
    priceTotal: Number(p.price_total),
  }));
}
