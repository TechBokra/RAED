import { type NextRequest, NextResponse } from 'next/server';

import { exchangeConfirmationCode } from '@/lib/auth/confirm';

/** يستقبل رابط تأكيد البريد من Supabase (PKCE) ويحوّله لجلسة ثم لصفحة المستخدم. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const path = await exchangeConfirmationCode(searchParams.get('code'), searchParams.get('next'));
  return NextResponse.redirect(`${origin}${path ?? '/login?reason=confirm_failed'}`);
}
