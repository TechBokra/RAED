/**
 * محدِّد معدّل بسيط في الذاكرة (نافذة ثابتة) للمسارات العامة الخفيفة مثل عدّ الإعلانات.
 * حدّه: لكل نسخة خادم على حدة (بلا Redis)، فهو يكبح الإغراق العارض ولا يغني عن جدار الحماية على المنصة.
 * الذاكرة محدودة: تُنظَّف المفاتيح المنتهية ويُقصّ العدد عند السقف.
 */
const MAX_KEYS = 5_000;
const hits = new Map<string, { count: number; resetAt: number }>();

/** هل يُسمح بطلب جديد لهذا المفتاح؟ يزيد العدّاد في كل استدعاء. */
export function allowRequest(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): boolean {
  if (hits.size >= MAX_KEYS) {
    for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
    if (hits.size >= MAX_KEYS) hits.clear();
  }
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/** عنوان العميل من ترويسة الوكيل (أول عنوان)؛ «unknown» إن غاب. */
export function clientKeyFromHeaders(requestHeaders: Headers): string {
  const forwarded = requestHeaders.get('x-forwarded-for');
  return forwarded?.split(',')[0]?.trim() || 'unknown';
}

export function clientKey(request: Request): string {
  return clientKeyFromHeaders(request.headers);
}

/** للاختبارات فقط. */
export function resetRateLimits(): void {
  hits.clear();
}
