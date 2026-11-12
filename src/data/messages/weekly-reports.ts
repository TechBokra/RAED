import 'server-only';

import { log } from '@/lib/log';
import { parseMetrics, type WeeklyMetrics } from '@/lib/reports/weekly';
import { createServerSupabase } from '@/lib/supabase/server';

export type WeeklyReportRow = {
  id: string;
  weekStart: string;
  status: 'draft' | 'published';
  childName: string;
  coachNote: string | null;
  publishedAt: string | null;
  metrics: WeeklyMetrics;
};

const COLUMNS =
  'id, week_start, status, coach_note, published_at, metrics, child_profiles(full_name)';

type Scope = 'guardian' | 'instructor' | 'admin';

/**
 * التقارير الأسبوعية حسب الدور. RLS تقصر كل دور على نطاقه: ولي الأمر يرى المنشور فقط،
 * والمدرب المسند يرى المسودات والمنشور، والإدارة ترى الكل. `firstNameOnly` للمدرب كبقية صفحاته.
 */
export async function getWeeklyReports(scope: Scope): Promise<WeeklyReportRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  let query = supabase
    .from('weekly_reports')
    .select(COLUMNS)
    .order('week_start', { ascending: false });
  if (scope === 'guardian') query = query.eq('status', 'published');
  const { data, error } = await query.limit(120);
  if (error) {
    log.error('getWeeklyReports failed', { code: error.code });
    return null;
  }

  return data.map((r) => {
    const full = r.child_profiles?.full_name ?? '';
    return {
      id: r.id,
      weekStart: r.week_start,
      status: r.status as WeeklyReportRow['status'],
      childName: scope === 'instructor' ? (full.split(/\s+/)[0] ?? '') : full,
      coachNote: r.coach_note,
      publishedAt: r.published_at,
      metrics: parseMetrics(r.metrics),
    };
  });
}
