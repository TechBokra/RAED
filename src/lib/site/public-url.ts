/**
 * عنوان الموقع العام من `NEXT_PUBLIC_SITE_URL` (بلا شرطة أخيرة). دالة نقية: المستدعي يمرّر القيمة.
 * يرجع null إن غاب أو لم يبدأ بـhttp(s) فلا نبني روابط من قيمة فاسدة.
 * (غير `site-url.ts` الذي يستنتج الأصل من ترويسات الطلب الحالي لرسائل الإدارة.)
 */
export function resolveSiteUrl(raw: string | undefined): string | null {
  const value = raw?.trim().replace(/\/+$/, '');
  return value && /^https?:\/\/[^\s/]+/.test(value) ? value : null;
}
