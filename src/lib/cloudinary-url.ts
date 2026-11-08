/**
 * روابط الصور العامة (نقية وبلا `node:crypto`): تُستورد من مكوّنات المتصفح بأمان.
 * التوقيع والتحقق بالسر في `cloudinary.ts` (خادم فقط)، وإدخاله في حزمة المتصفح يضيف ~135KB.
 */

export type ImageFit = 'fill' | 'contain';

/**
 * رابط صورة محسَّن لمساحة بعينها. يُدخل التحويل بعد `/image/upload/`:
 * fill = قصّ ذكي (g_auto) على نسبة المساحة، contain = تصغير كامل دون قص (للشعارات).
 * trim = قصّ الهوامش الفارغة حول الصورة أولًا (للشعارات المرفوعة بخلفية بيضاء واسعة).
 * رابط غير سحابي يُرجَع كما هو (لا نحوّل ما لا نعرفه).
 */
export function transformedImageUrl(
  url: string,
  opts: { width: number; ratio?: string | undefined; fit: ImageFit; trim?: boolean | undefined },
): string {
  const marker = '/image/upload/';
  const at = url.indexOf(marker);
  if (!url.startsWith('https://res.cloudinary.com/') || at === -1) return url;
  const width = Math.min(2400, Math.max(16, Math.round(opts.width)));
  const parts = ['f_auto', 'q_auto:good', 'dpr_auto'];
  if (opts.fit === 'fill') {
    if (opts.ratio && /^\d{1,3}:\d{1,3}$/.test(opts.ratio)) parts.push(`ar_${opts.ratio}`);
    parts.push('c_fill', 'g_auto', `w_${width}`);
  } else {
    parts.push('c_limit', `w_${width}`);
  }
  const trim = opts.trim ? 'e_trim:10/' : '';
  return `${url.slice(0, at + marker.length)}${trim}${parts.join(',')}/${url.slice(at + marker.length)}`;
}

const PUBLIC_ID = /^[a-zA-Z0-9][a-zA-Z0-9/_-]{0,200}$/;

/** رابط صورة عامة محسَّنة. يرجع null لمعرّف غير صالح بدل بناء رابط مشبوه. */
export function imageUrl(cloudName: string, publicId: string, width: number): string | null {
  if (!PUBLIC_ID.test(publicId) || publicId.includes('..')) return null;
  if (!Number.isInteger(width) || width < 16 || width > 2400) return null;
  return `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_${width}/${publicId}`;
}
