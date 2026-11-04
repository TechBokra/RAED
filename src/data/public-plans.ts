import 'server-only';

import { cache } from 'react';

import type { AgeBand } from '@/lib/age';
import type { OutlineSession } from '@/lib/plan-detail';
import { cachedPublic, PUBLIC_TAGS } from '@/lib/public-cache';
import { createPublicSupabase } from '@/lib/supabase/public';

export type PublicPlan = {
  id: string;
  name: string;
  programId: string;
  programName: string;
  ageBand: AgeBand | null;
  sessionsCount: number;
  durationMonths: number;
  priceTotal: number;
};

const load = cachedPublic<PublicPlan[] | null>(
  ['public-plans'],
  PUBLIC_TAGS.plans,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const { data, error } = await supabase
      .from('program_plans')
      .select(
        'id, name, sessions_count, duration_months, price_total, program_id, programs!inner(name, age_band, is_active)',
      )
      .eq('is_active', true)
      .eq('programs.is_active', true)
      .order('sessions_count', { ascending: true });
    if (error) throw new Error(`plans: ${error.code}`);
    return data.map((p) => ({
      id: p.id,
      name: p.name,
      programId: p.program_id,
      programName: p.programs?.name ?? '',
      ageBand: p.programs?.age_band ?? null,
      sessionsCount: p.sessions_count,
      durationMonths: p.duration_months,
      priceTotal: Number(p.price_total),
    }));
  },
  null,
);

/**
 * الخطط المفعّلة للزوار (قراءة عامة تسمح بها RLS للخطط والبرامج المفعّلة فقط، ومخزَّنة مؤقتًا).
 * null = تعذّر التحميل (لا نعرض «لا خطط» كأنها حقيقة عند الخطأ).
 */
export const getPublicPlans = cache(load);

/**
 * المنهج المعتمد لكل برنامج مفعّل (عناوين الجلسات ومجالاتها) عبر دالة `program_outline` العامة.
 * يُخزَّن مع الخطط بالوسم نفسه فيتجدد عند اعتماد جلسة أو تغيير خطة. {} = تعذّر التحميل (تُعرض الباقات بلا تفصيل المنهج).
 */
const loadOutlines = cachedPublic<Record<string, OutlineSession[]>>(
  ['public-plan-outlines'],
  PUBLIC_TAGS.plans,
  async () => {
    const supabase = createPublicSupabase();
    if (!supabase) throw new Error('supabase env missing');
    const plans = await load();
    const ids = [...new Set((plans ?? []).map((p) => p.programId))];
    const entries = await Promise.all(
      ids.map(async (id) => {
        const { data, error } = await supabase.rpc('program_outline', { p_program: id });
        if (error) throw new Error(`outline: ${error.code}`);
        return [
          id,
          data.map((r) => ({ position: r.session_position, domain: r.domain, title: r.title })),
        ] as const;
      }),
    );
    return Object.fromEntries(entries);
  },
  {},
);

export const getPlanOutlines = cache(loadOutlines);
