import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type AdminEnrollmentRow = {
  id: string;
  status: Database['public']['Enums']['enrollment_status'];
  childName: string;
  guardianName: string;
  planName: string;
  amount: number;
  discountCode: string | null;
  discountAmount: number;
  reference: string;
  paymentMethod: string | null;
  createdAt: string;
  instructorId: string | null;
  /** رابط مؤقت (5 دقائق) لعرض الإيصال، لصفوف «بانتظار التأكيد» فقط. */
  receiptUrl: string | null;
};

/** الاشتراكات للإدارة: بانتظار التأكيد أولًا. روابط الإيصالات مؤقتة وتُولَّد بجلسة الإداري (سياسة التخزين). */
export async function getAdminEnrollments(limit = 100): Promise<AdminEnrollmentRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('enrollments')
    .select(
      'id, status, amount, discount_code, discount_amount, payment_reference, payment_method, receipt_path, created_at, instructor_id, child_profiles(full_name), program_plans(name), guardian:user_profiles!enrollments_guardian_id_fkey(full_name)',
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) return null;

  const rows = await Promise.all(
    data.map(async (e) => {
      let receiptUrl: string | null = null;
      if (e.status === 'awaiting_verification' && e.receipt_path) {
        const signed = await supabase.storage.from('receipts').createSignedUrl(e.receipt_path, 300);
        receiptUrl = signed.data?.signedUrl ?? null;
      }
      return {
        id: e.id,
        status: e.status,
        childName: e.child_profiles?.full_name ?? '',
        guardianName: e.guardian?.full_name ?? '',
        planName: e.program_plans?.name ?? '',
        amount: Number(e.amount),
        discountCode: e.discount_code,
        discountAmount: Number(e.discount_amount),
        reference: e.payment_reference,
        paymentMethod: e.payment_method,
        createdAt: e.created_at,
        instructorId: e.instructor_id,
        receiptUrl,
      } satisfies AdminEnrollmentRow;
    }),
  );

  const order = (s: string) => (s === 'awaiting_verification' ? 0 : 1);
  return rows.sort((a, b) => order(a.status) - order(b.status));
}

export type PaymentSettingsValues = { instapay: string; vodafoneCash: string };

export async function getPaymentSettings(): Promise<PaymentSettingsValues | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', ['payment.instapay', 'payment.vodafone_cash']);
  if (error) return null;
  const get = (k: string) => {
    const v = data.find((r) => r.key === k)?.value;
    return typeof v === 'string' ? v : '';
  };
  return { instapay: get('payment.instapay'), vodafoneCash: get('payment.vodafone_cash') };
}
