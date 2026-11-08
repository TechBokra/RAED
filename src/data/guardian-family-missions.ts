import 'server-only';

import { ageBandFor } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { cairoWeekStart, parseEngagementConfig } from '@/lib/engagement/engagement';
import { buildFamilyMissionViews, type FamilyMissionView } from '@/lib/engagement/family';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type FamilyMissions = { goal: number; views: FamilyMissionView[] };

/**
 * مهام الأسرة لأبناء ولي الأمر هذا الأسبوع. RLS تحصر الصفوف في أبنائه، وما يظهر من النص تقرره
 * `buildFamilyMissionViews` حسب الفئة العمرية. null عند تعذّر القراءة (لا نعرض أرقامًا ناقصة).
 */
export async function getFamilyMissions(): Promise<FamilyMissions | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const today = cairoToday();
  const weekStart = cairoWeekStart(today);

  const [childrenRes, actsRes, configRes] = await Promise.all([
    supabase
      .from('child_profiles')
      .select('id, full_name, birth_date')
      .is('archived_at', null)
      .order('created_at', { ascending: true }),
    supabase
      .from('daily_activities')
      .select('child_id, slot, status, body')
      .gte('assigned_for', weekStart)
      .lte('assigned_for', today),
    supabase.rpc('engagement_config'),
  ]);
  if (childrenRes.error || actsRes.error || configRes.error) {
    log.error('family missions read failed', {
      code: (childrenRes.error ?? actsRes.error ?? configRes.error)?.code,
    });
    return null;
  }

  const views = buildFamilyMissionViews(
    childrenRes.data.map((c) => ({
      id: c.id,
      name: c.full_name,
      band: ageBandFor(c.birth_date, today),
    })),
    actsRes.data.map((a) => ({
      childId: a.child_id,
      slot: a.slot,
      status: a.status,
      body: a.body,
    })),
  );
  return { goal: parseEngagementConfig(configRes.data).weeklyGoal, views };
}
