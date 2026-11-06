import { type NextRequest, NextResponse } from 'next/server';

import { isCronAuthorized } from '@/lib/cron-auth';
import { sendSessionReminders } from '@/lib/jobs/send-session-reminders';

/** مهمة يومية (Vercel Cron) تُرسل تذكيرات جلسات الـ24 ساعة القادمة. محميّة بـCRON_SECRET. */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await sendSessionReminders();
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 500 });
  }
  return NextResponse.json({ ok: true, reminded: result.reminded });
}
