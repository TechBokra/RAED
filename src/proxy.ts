import type { NextRequest } from 'next/server';

import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_MAX_AGE_SECONDS,
  attributionFromParams,
  encodeAttribution,
} from '@/lib/growth/attribution';
import { updateSession } from '@/lib/supabase/proxy-session';

export async function proxy(request: NextRequest) {
  const response = await updateSession(request);

  // مصدر الزيارة: كوكي أولي قصير (٣٠ يومًا) يحمل وسم الحملة فقط، بلا مُعرِّف شخصي.
  // لا يُحفظ شيء في القاعدة إلا عند التسجيل وبمفتاح `growth.source_tracking` (انظر actions/auth.ts).
  // آخر وسم يغلب السابق. الطلبات بلا وسوم لا تكتب كوكي، فتبقى الصفحات العامة قابلة للتخزين كما هي.
  if (request.method === 'GET') {
    const attribution = attributionFromParams((k) => request.nextUrl.searchParams.get(k));
    if (attribution) {
      response.cookies.set(ATTRIBUTION_COOKIE, encodeAttribution(attribution), {
        maxAge: ATTRIBUTION_MAX_AGE_SECONDS,
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
      });
    }
  }
  return response;
}

export const config = {
  // كل المسارات ما عدا الملفات الثابتة والصور
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
