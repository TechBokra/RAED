import { type NextRequest, NextResponse } from 'next/server';

import { isCronAuthorized } from '@/lib/cron-auth';
import { assignDailyChallenges } from '@/lib/jobs/assign-challenges';

/** مهمة يومية (Vercel Cron) تسند تحدي اليوم. محميّة بـCRON_SECRET. */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await assignDailyChallenges();
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 500 });
  }
  return NextResponse.json({ ok: true, assigned: result.assigned });
}
