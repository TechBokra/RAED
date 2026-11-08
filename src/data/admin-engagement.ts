import 'server-only';

import { type EngagementConfig, parseEngagementConfig } from '@/lib/engagement/engagement';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type AdminPointsRule = {
  key: string;
  points: number;
  isActive: boolean;
  description: string | null;
};

export type AdminPhrase = {
  id: string;
  context: string;
  ageBand: string | null;
  body: string;
  isActive: boolean;
};

export type AdminEngagement = {
  config: EngagementConfig;
  rules: AdminPointsRule[];
  phrases: AdminPhrase[];
};

/** إعدادات رحلة الأسبوع وقواعد النقاط وعبارات المرشد لشاشة الإدارة. null عند الفشل. */
export async function getAdminEngagement(): Promise<AdminEngagement | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [configRes, rulesRes, phrasesRes] = await Promise.all([
    supabase.rpc('engagement_config'),
    supabase.from('points_rules').select('key, points, is_active, description').order('key'),
    supabase
      .from('guide_phrases')
      .select('id, context, age_band, body, is_active')
      .order('context')
      .order('age_band', { nullsFirst: true })
      .order('created_at'),
  ]);
  if (configRes.error || rulesRes.error || phrasesRes.error) {
    log.error('getAdminEngagement failed', {
      code: (configRes.error ?? rulesRes.error ?? phrasesRes.error)?.code,
    });
    return null;
  }
  return {
    config: parseEngagementConfig(configRes.data),
    rules: rulesRes.data.map((r) => ({
      key: r.key,
      points: r.points,
      isActive: r.is_active,
      description: r.description,
    })),
    phrases: phrasesRes.data.map((p) => ({
      id: p.id,
      context: p.context,
      ageBand: p.age_band,
      body: p.body,
      isActive: p.is_active,
    })),
  };
}

/** عدد التحديات المنشورة في المحورين الديني والصحي (مانع إطلاق مسجّل). null عند الفشل. */
export async function countSensitivePublishedChallenges(): Promise<number | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { count, error } = await supabase
    .from('challenge_items')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'published')
    .in('domain', ['religious', 'health']);
  if (error) {
    log.error('countSensitivePublishedChallenges failed', { code: error.code });
    return null;
  }
  return count ?? 0;
}
