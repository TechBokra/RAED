import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

import { protectedPrefixFor } from '@/lib/auth/roles';
import { readPublicEnv } from '@/lib/env';
import type { Database } from '@/types/supabase';

/**
 * يجدّد جلسة Supabase في كل طلب (الكوكيز)، ويمنع غير المسجّلين من المسارات المحمية.
 * التحقق من **الدور** لا يتم هنا (لا استعلام قاعدة في الـproxy)، بل في requireRole داخل الصفحات،
 * ومن وراء ذلك كله RLS في القاعدة.
 */
/** هل في الطلب كوكي جلسة Supabase؟ (قد تتجزأ إلى `.0` و`.1`). */
function hasSessionCookie(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const env = readPublicEnv();
  let response = NextResponse.next({ request });
  if (!env) return response; // المتغيرات غير مضبوطة: الصفحات العامة تعمل، والمحمية غير موجودة بعد.

  // أداء: زائر بلا كوكي جلسة لا يحتاج اتصالًا بـSupabase إطلاقًا. المسار المحمي يحوَّل للدخول مباشرة،
  // والعام يمر كما هو (فتبقى الصفحات العامة قابلة للتخزين على الحافة دون أي استدعاء خارجي لكل زيارة).
  if (!hasSessionCookie(request)) {
    if (protectedPrefixFor(request.nextUrl.pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
      return NextResponse.redirect(url);
    }
    return response;
  }

  const supabase = createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (items) => {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getUser();

  if (!data.user && protectedPrefixFor(request.nextUrl.pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return response;
}
