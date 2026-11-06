import 'server-only';

import { cairoToday } from '@/lib/cairo-time';
import { log } from '@/lib/log';
import { previousWeekStart } from '@/lib/reports/weekly';
import { createAdminSupabase } from '@/lib/supabase/admin';

export type WeeklyReportsResult =
  | { ok: true; week: string; generated: number }
  | { ok: false; reason: 'not_configured' | 'failed' };

/** يولّد مسودات تقارير الأسبوع الماضي (أو أسبوعًا محددًا) لكل اشتراك له نشاط. */
export async function generateWeeklyReports(week?: string): Promise<WeeklyReportsResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, reason: 'not_configured' };
  const target = week ?? previousWeekStart(cairoToday());
  if (!target) return { ok: false, reason: 'failed' };
  const { data, error } = await admin.rpc('generate_weekly_reports', { p_week: target });
  if (error) {
    log.error('generate_weekly_reports failed', { code: error.code });
    return { ok: false, reason: 'failed' };
  }
  return { ok: true, week: target, generated: typeof data === 'number' ? data : 0 };
}
