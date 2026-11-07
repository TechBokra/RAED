import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * التحقق من توقيع ويبهوك XPay.
 *
 * الويبهوك هو المصدر الوحيد الذي نصدّق منه أن القسط دُفع؛ عودة ولي الأمر إلى الموقع بعد الدفع ليست
 * دليلًا لأن رابط النجاح يستطيع أي شخص فتحه دون دفع. وبما أن الويبهوك طلب HTTP على رابط عام،
 * فالتوقيع هو ما يثبت أن المرسل هو XPay.
 *
 * الترويسة `XPay-Signature`: `t=<ثوانٍ>,v1=<hex>` و`v1` = HMAC-SHA256 للنص `${t}.${الجسم الخام}`
 * بمفتاح `whsec_…`. الجسم الخام حرفيًا (لا JSON.parse ثم stringify)، والمقارنة بزمن ثابت،
 * ونافذة ٥ دقائق تمنع إعادة إرسال طلب قديم صحيح.
 */

const SIGNATURE_TOLERANCE_SECONDS = 300;

export type SignatureFailure =
  'missing_header' | 'malformed_header' | 'stale_timestamp' | 'bad_signature' | 'missing_secret';

export type SignatureResult = { ok: true } | { ok: false; reason: SignatureFailure };

/** `t=1700000000,v1=abc…` ← { timestamp, signature }. يتجاهل الأجزاء الزائدة ويثبت على أول v1. */
export function parseSignatureHeader(
  header: string | null | undefined,
): { timestamp: number; signature: string } | null {
  if (!header) return null;
  let timestamp: number | null = null;
  let signature: string | null = null;

  for (const part of header.split(',')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't' && /^\d+$/.test(value)) timestamp = Number(value);
    else if (key === 'v1' && signature === null && /^[0-9a-f]+$/i.test(value)) {
      signature = value.toLowerCase();
    }
  }

  if (timestamp === null || signature === null) return null;
  return { timestamp, signature };
}

function safeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

export function verifyXpaySignature(
  rawBody: string,
  header: string | null | undefined,
  secret: string | null | undefined,
  nowSeconds: number,
): SignatureResult {
  if (!secret) return { ok: false, reason: 'missing_secret' };
  if (!header) return { ok: false, reason: 'missing_header' };

  const parsed = parseSignatureHeader(header);
  if (!parsed) return { ok: false, reason: 'malformed_header' };

  // الفرق المطلق: توقيع من المستقبل مرفوض كالقديم.
  if (Math.abs(nowSeconds - parsed.timestamp) > SIGNATURE_TOLERANCE_SECONDS) {
    return { ok: false, reason: 'stale_timestamp' };
  }

  const expected = createHmac('sha256', secret)
    .update(`${parsed.timestamp}.${rawBody}`)
    .digest('hex');

  return safeEqualHex(parsed.signature, expected)
    ? { ok: true }
    : { ok: false, reason: 'bad_signature' };
}
