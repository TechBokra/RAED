/**
 * مصدر الزائر (قناة الوصول) وكود دعوة الصديق. دوال نقية بلا وصول لمتصفح أو قاعدة.
 * المسار: الوسوم في الرابط ← كوكي أولي قصير العمر (proxy.ts) ← بيانات التسجيل الوصفية (auth.ts) ← مُشغِّل القاعدة يحفظها.
 * التنقية هنا تطابق `attr_clean` في القاعدة (حروف صغيرة وأرقام و _ . - حتى 64)، والقاعدة تعيد التنقية دائمًا.
 */

export const ATTRIBUTION_COOKIE = 'raed_attr';
export const ATTRIBUTION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const REFERRAL_CODE = /^RAED-[A-HJ-NP-Z2-9]{6}$/;

export type Attribution = {
  source: string | null;
  medium: string | null;
  campaign: string | null;
  referralCode: string | null;
};

export function cleanTag(raw: string | null | undefined): string | null {
  const v = (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '')
    .slice(0, 64);
  return v === '' ? null : v;
}

function cleanReferral(raw: string | null | undefined): string | null {
  const v = (raw ?? '').trim().toUpperCase();
  return REFERRAL_CODE.test(v) ? v : null;
}

/** وسوم UTM وكود `ref` من الرابط. null إن لم يوجد شيء (فلا نكتب كوكي بلا داعٍ). */
export function attributionFromParams(get: (key: string) => string | null): Attribution | null {
  const a: Attribution = {
    source: cleanTag(get('utm_source')),
    medium: cleanTag(get('utm_medium')),
    campaign: cleanTag(get('utm_campaign')),
    referralCode: cleanReferral(get('ref')),
  };
  return a.source || a.medium || a.campaign || a.referralCode ? a : null;
}

export function encodeAttribution(a: Attribution): string {
  return JSON.stringify([a.source, a.medium, a.campaign, a.referralCode]);
}

/** يقرأ قيمة الكوكي. أي شكل غير متوقع = null (لا نثق بمحتوى يعدّله الزائر). */
export function decodeAttribution(raw: string | undefined): Attribution | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length !== 4) return null;
    const [s, m, c, r] = parsed as unknown[];
    const str = (v: unknown) => (typeof v === 'string' ? v : null);
    const a: Attribution = {
      source: cleanTag(str(s)),
      medium: cleanTag(str(m)),
      campaign: cleanTag(str(c)),
      referralCode: cleanReferral(str(r)),
    };
    return a.source || a.medium || a.campaign || a.referralCode ? a : null;
  } catch {
    return null;
  }
}

/**
 * بيانات المستخدم الوصفية للتسجيل. كل جزء يعمل بمفتاحه المستقل:
 * `tracking` للوسوم، و`invite` لكود الدعوة. المفتاح المغلق لا يمرّ منه شيء.
 */
export function attributionMetadata(
  a: Attribution | null,
  open: { tracking: boolean; invite: boolean },
): Record<string, string> {
  const meta: Record<string, string> = {};
  if (!a) return meta;
  if (open.tracking) {
    if (a.source) meta['attr_source'] = a.source;
    if (a.medium) meta['attr_medium'] = a.medium;
    if (a.campaign) meta['attr_campaign'] = a.campaign;
  }
  if (open.invite && a.referralCode) meta['attr_ref'] = a.referralCode;
  return meta;
}
