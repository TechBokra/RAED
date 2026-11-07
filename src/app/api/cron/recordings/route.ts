import { type NextRequest, NextResponse } from 'next/server';

import { isCronAuthorized } from '@/lib/cron-auth';
import { purgeRecordings } from '@/lib/jobs/purge-recordings';

/** مهمة يومية (Vercel Cron): حذف التسجيلات المنتهية مدة حفظها. محميّة بـCRON_SECRET (بلا سر = ترفض دائمًا). */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get('authorization'), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const result = await purgeRecordings();
  if (!result.ok) {
    // «no_daily»: لا غرف فيديو بعد فلا تسجيلات؛ ليس خطأً.
    const status = result.reason === 'no_daily' ? 200 : 500;
    return NextResponse.json({ ok: false, reason: result.reason }, { status });
  }
  return NextResponse.json(result);
}
