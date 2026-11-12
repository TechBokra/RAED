import { type NextRequest, NextResponse } from 'next/server';

import { registerAdClick } from '@/data/site/ads';
import { isSectionEnabled } from '@/data/site/site-sections';
import { allowRequest, clientKey } from '@/lib/rate-limit';

/**
 * نقرة إعلان: تُعدّ على الخادم (مع الصفحة المصدر من `?p=`) ثم يُحوَّل الزائر.
 * الأمان: الزائر يرسل المعرّف فقط، والهدف يأتي من القاعدة (دالة register_ad_click)؛ فلا يصير المسار تحويلًا مفتوحًا
 * إلى أي عنوان. إعلان غير شغّال أو مفتاح الإعلانات مغلق أو أي خطأ → الرئيسية.
 */
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const home = new URL('/', request.nextUrl.origin);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.redirect(home, 302);
  // إغراق بالنقرات: يُحوَّل للرئيسية دون عدّ
  if (!allowRequest(`ad-click:${clientKey(request)}`, 30, 60_000)) {
    return NextResponse.redirect(home, 302);
  }
  if (!(await isSectionEnabled('ads.enabled'))) return NextResponse.redirect(home, 302);

  const slot = request.nextUrl.searchParams.get('p') ?? '';
  const target = await registerAdClick(id, /^[a-z-]{1,40}:mid$/.test(slot) ? slot : undefined);
  if (!target) return NextResponse.redirect(home, 302);
  try {
    return NextResponse.redirect(
      target.startsWith('/') ? new URL(target, request.nextUrl.origin) : new URL(target),
      302,
    );
  } catch {
    return NextResponse.redirect(home, 302);
  }
}
