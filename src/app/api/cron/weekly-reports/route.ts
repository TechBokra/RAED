import { type NextRequest, NextResponse } from 'next/server';

import { isCronAuthorized } from '@/lib/cron-auth';
import { generateWeeklyReports } from '@/lib/jobs/generate-weekly-reports';

/** مهمة أسبوعية (السبت صباحًا) تولّد مسودات تقارير الأسبوع الماضي. محميّة بـCRON_SECRET. */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await generateWeeklyReports();
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 500 });
  }
  return NextResponse.json({ ok: true, week: result.week, generated: result.generated });
}
