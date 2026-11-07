import { NextResponse } from 'next/server';

import { log } from '@/lib/log';
import { isGatewayEnabled, recordGatewayPayment } from '@/lib/payments/gateway-events';
import { readXpayConfig } from '@/lib/payments/xpay-client';
import { isHandledEvent, parseXpayEvent } from '@/lib/payments/xpay-event';
import { verifyXpaySignature } from '@/lib/payments/xpay-signature';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * ويبهوك XPay: المصدر الوحيد لتأكيد دفع قسط عبر البوابة (صفحة النجاح ليست دليلًا).
 *
 * مغلق افتراضيًا: يرد 503 ما لم يكن مزوّد الدفع `xpay` في إعدادات اللوحة ومفاتيح XPay مضبوطة في البيئة.
 *
 * طبقات الحماية: (١) توقيع HMAC على الجسم الخام، (٢) منع تكرار الحدث برقمه في `payment_events`،
 * (٣) مقارنة المبلغ بالقسط في القاعدة، (٤) الدالة مسموحة لـservice_role فقط.
 *
 * نرد 200 حتى على حدث مرفوض (مبلغ مختلف، قسط غير موجود): الرفض سُجّل وإعادة الإرسال لن تصلحه،
 * ولا نرد بخطأ إلا حين يكون العيب عندنا (القاعدة غير متاحة) لتعيد البوابة المحاولة.
 */
export async function POST(request: Request) {
  const config = readXpayConfig();
  const enabled = await isGatewayEnabled();
  if (!config || enabled === null) {
    return NextResponse.json({ error: 'gateway not configured' }, { status: 503 });
  }
  if (!enabled) return NextResponse.json({ error: 'gateway disabled' }, { status: 503 });

  // النص الخام قبل أي تحليل: request.json() يعيد بناء الجسم فيفشل التوقيع.
  const rawBody = await request.text();
  const signature = verifyXpaySignature(
    rawBody,
    request.headers.get('xpay-signature'),
    config.webhookSecret,
    Math.floor(Date.now() / 1000),
  );
  if (!signature.ok) {
    log.warn('xpay webhook: signature rejected', { reason: signature.reason });
    return NextResponse.json({ error: 'invalid signature' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const event = parseXpayEvent(body);
  if (!event) return NextResponse.json({ received: true, outcome: 'unparsable' });
  if (!isHandledEvent(event.type)) {
    return NextResponse.json({ received: true, outcome: 'ignored_type' });
  }
  if (!event.installmentId) {
    log.warn('xpay webhook: event without installment id');
    return NextResponse.json({ received: true, outcome: 'no_installment' });
  }

  const result = await recordGatewayPayment({
    eventId: event.id,
    eventType: event.type,
    installmentId: event.installmentId,
    amountMinor: event.amountMinor,
    sessionId: event.sessionId,
    payload: body,
  });
  if (!result.ok) return NextResponse.json({ error: 'could not record payment' }, { status: 500 });
  return NextResponse.json({ received: true, outcome: result.outcome });
}
