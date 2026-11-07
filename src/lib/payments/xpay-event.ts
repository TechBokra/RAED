/**
 * قراءة حدث الويبهوك القادم من XPay وتحويله إلى حقول نعرفها.
 *
 * الجسم بيانات خارجية وليس مصدر ثقة حتى بعد التحقق من التوقيع: التوقيع يثبت أن XPay أرسلته لا أن
 * المبلغ صحيح ولا أن القسط لنا؛ لذلك يُقارَن المبلغ بالقسط في القاعدة (`record_gateway_installment_payment`).
 * معرّف القسط يصل في `metadata.orderId`، نضعه نحن عند إنشاء جلسة الدفع.
 */

/** الأحداث التي نتصرف بها. أي حدث آخر يُتجاهل. */
const HANDLED_EVENTS = ['checkout.session.completed'] as const;

export type ParsedEvent = {
  id: string;
  type: string;
  /** معرّف القسط (uuid) من metadata، أو null. */
  installmentId: string | null;
  sessionId: string | null;
  /** بالقرش كما ترسله البوابة. */
  amountMinor: number | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
}

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function intOrNull(v: unknown): number | null {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0) return v;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
  return null;
}

export function parseXpayEvent(raw: unknown): ParsedEvent | null {
  const root = obj(raw);
  if (!root) return null;

  const id = str(root.id);
  const type = str(root.type);
  if (!id || !type) return null;

  // الشكل المتوقع { id, type, data: { object } }؛ وإن جاء مسطحًا نقرأ من الجذر بدل إضاعة الحدث.
  const data = obj(root.data);
  const object = obj(data?.object) ?? obj(data) ?? root;

  const metadata = obj(object.metadata) ?? obj(root.metadata);
  const rawId = str(metadata?.orderId) ?? str(metadata?.order_id);
  // لازم UUID حقيقي: نمرره لدالة تأخذ uuid، والنص الغريب يرمي خطأً بدل أن يُرفض بهدوء.
  const installmentId = rawId && UUID.test(rawId) ? rawId.toLowerCase() : null;

  const paymentIntent = obj(object.paymentIntent);
  const objectId = str(object.id);

  return {
    id,
    type,
    installmentId,
    sessionId: objectId?.startsWith('cs_')
      ? objectId
      : (str(object.checkoutSessionId) ?? str(object.sessionId)),
    amountMinor:
      intOrNull(object.amountTotal) ?? intOrNull(paymentIntent?.amount) ?? intOrNull(object.amount),
  };
}

export function isHandledEvent(type: string): boolean {
  return (HANDLED_EVENTS as readonly string[]).includes(type);
}
