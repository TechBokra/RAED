import { type NextRequest, NextResponse } from 'next/server';

import { isCronAuthorized } from '@/lib/cron-auth';
import { processInstallments } from '@/lib/jobs/process-installments';

/** مهمة يومية (Vercel Cron) لتذكيرات الأقساط وتأخرها. محميّة بـCRON_SECRET. */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await processInstallments();
  if (!result.ok) {
    return NextResponse.json({ ok: false, reason: result.reason }, { status: 500 });
  }
  return NextResponse.json(result);
}
