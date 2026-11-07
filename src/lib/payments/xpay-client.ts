import 'server-only';

import type { GatewayMethod } from '@/lib/finance/model';
import { log } from '@/lib/log';

/**
 * الاتصال بـXPay لإنشاء جلسة دفع. الملف `server-only` فيفشل البناء إن استوردته واجهة المتصفح بالخطأ،
 * فلا يتسرب المفتاح السري. المفاتيح من متغيرات البيئة لا من القاعدة أبدًا.
 *
 * لا نثق بالرد: رابط ناقص أو رقم جلسة فارغ = فشل صريح بدل تحويل ولي الأمر إلى صفحة مكسورة.
 * هذه الوحدة جاهزة لكن غير مفعّلة: لا يستدعيها شيء ما لم يكن مزوّد الدفع `xpay` في الإعدادات
 * والمفاتيح موجودة (تفعيل الربط قرار المالك لاحقًا).
 */

const API_BASE = 'https://api.xpay.app';
const SESSION_MINUTES = 60;
const TIMEOUT_MS = 15_000;

export type XpayConfig = { secretKey: string; webhookSecret: string };

export function readXpayConfig(): XpayConfig | null {
  const secretKey = process.env.XPAY_SECRET_KEY?.trim();
  const webhookSecret = process.env.XPAY_WEBHOOK_SECRET?.trim();
  if (!secretKey || !webhookSecret) return null;
  return { secretKey, webhookSecret };
}

export type CheckoutSessionInput = {
  /** معرّف القسط (يعود في metadata مع الحدث). */
  installmentId: string;
  /** بالجنيه (قد يحوي قرشين)؛ يُحوَّل للقرش هنا. */
  amount: number;
  description: string;
  methods: GatewayMethod[];
  successUrl: string;
  cancelUrl: string;
};

export type CheckoutSessionResult =
  { ok: true; sessionId: string; url: string } | { ok: false; error: string };

const GENERIC_ERROR = 'تعذّر فتح صفحة الدفع. حاول مرة أخرى أو ادفع بالتحويل.';

export async function createCheckoutSession(
  input: CheckoutSessionInput,
): Promise<CheckoutSessionResult> {
  const config = readXpayConfig();
  if (!config) return { ok: false, error: GENERIC_ERROR };

  const unitAmount = Math.round(input.amount * 100);
  if (!Number.isInteger(unitAmount) || unitAmount <= 0) {
    log.error('xpay: invalid amount');
    return { ok: false, error: GENERIC_ERROR };
  }

  const body = {
    mode: 'payment',
    uiMode: 'hosted',
    currency: 'EGP',
    locale: 'ar',
    submitType: 'PAY',
    expiresAfterMinutes: SESSION_MINUTES,
    lineItems: [
      {
        priceData: {
          currency: 'EGP',
          // بالقرش: دالة القاعدة تقارن بـ amount*100؛ أي تغيير هنا يلزم أن يطابقه هناك.
          unitAmount,
          productData: { name: input.description },
        },
        quantity: 1,
      },
    ],
    paymentMethodTypes: input.methods,
    afterCompletion: { type: 'redirect', redirect: { url: input.successUrl } },
    cancelUrl: input.cancelUrl,
    // يربط الدفعة بالقسط؛ الويبهوك يقرأه ومن دونه لا نعرف الدفعة لمن.
    metadata: { orderId: input.installmentId, kind: 'installment' },
  };

  const send = (payload: Record<string, unknown>) =>
    fetch(`${API_BASE}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });

  let response: Response;
  try {
    response = await send(body);
  } catch (error) {
    log.error('xpay: network failure', { error });
    return { ok: false, error: GENERIC_ERROR };
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    // وسيلة دفع مختارة غير مفعّلة في حساب XPay: خطأ إعداد لا يمنع ولي الأمر من الدفع،
    // فنعيد دون تحديد الوسائل ليعرض الحساب ما فُعّل فعلًا.
    if (response.status === 400 && text.includes('not enabled for this merchant')) {
      log.warn('xpay: payment method not enabled, retrying without methods');
      const { paymentMethodTypes: _omit, ...withoutMethods } = body;
      try {
        response = await send(withoutMethods);
      } catch (error) {
        log.error('xpay: network failure on retry', { error });
        return { ok: false, error: GENERIC_ERROR };
      }
    }
    if (!response.ok) {
      log.error('xpay: session rejected', { status: response.status });
      return { ok: false, error: GENERIC_ERROR };
    }
  }

  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  const sessionId = typeof payload?.id === 'string' ? payload.id : '';
  const url = typeof payload?.url === 'string' ? payload.url : '';
  if (!sessionId || !url.startsWith('https://')) {
    log.error('xpay: unexpected response', { hasId: Boolean(sessionId), hasUrl: Boolean(url) });
    return { ok: false, error: GENERIC_ERROR };
  }
  return { ok: true, sessionId, url };
}
