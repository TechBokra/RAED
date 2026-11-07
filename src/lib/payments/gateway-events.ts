import 'server-only';

import { parsePaymentsConfig, PAYMENTS_KEY } from '@/lib/finance/model';
import { log } from '@/lib/log';
import { createAdminSupabase } from '@/lib/supabase/admin';

/** هل مزوّد الدفع المضبوط في اللوحة هو XPay؟ (يُقرأ بمفتاح الخدمة لأن الويبهوك بلا جلسة مستخدم.) */
export async function isGatewayEnabled(): Promise<boolean | null> {
  const admin = createAdminSupabase();
  if (!admin) return null;
  const { data } = await admin
    .from('site_settings')
    .select('value')
    .eq('key', PAYMENTS_KEY)
    .maybeSingle();
  return parsePaymentsConfig(data?.value).provider === 'xpay';
}

export type RecordResult = { ok: true; outcome: string } | { ok: false };

/**
 * يسجّل دفع قسط من ويبهوك موقَّع. المقارنة بالمبلغ ومنع التكرار والتفعيل كلها داخل دالة القاعدة
 * (للخدمة فقط). الفشل هنا يعني عيبًا عندنا فيعيد المرسل المحاولة.
 */
export async function recordGatewayPayment(input: {
  eventId: string;
  eventType: string;
  installmentId: string;
  /** قد يغيب من الحدث: نمرّر -1 فيُرفض كمبلغ مختلف بدل أن يُقبل دفعًا. */
  amountMinor: number | null;
  sessionId: string | null;
  payload: unknown;
}): Promise<RecordResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false };
  const { data, error } = await admin.rpc('record_gateway_installment_payment', {
    p_event_id: input.eventId,
    p_event_type: input.eventType,
    p_installment: input.installmentId,
    p_amount_minor: input.amountMinor ?? -1,
    p_session_id: input.sessionId ?? '',
    // لا بيانات بطاقة في جسم الويبهوك؛ نحفظه كاملًا للتشخيص.
    p_payload: input.payload as never,
  });
  if (error) {
    log.error('record_gateway_installment_payment failed', { code: error.code });
    return { ok: false };
  }
  const outcome = (data as { outcome?: string } | null)?.outcome ?? 'unknown';
  if (outcome === 'amount_mismatch' || outcome === 'installment_not_found') {
    log.error('xpay webhook: event rejected', { outcome });
  }
  return { ok: true, outcome };
}
