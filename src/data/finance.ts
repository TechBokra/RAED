import 'server-only';

import {
  COSTS_KEY,
  type CostsConfig,
  INSTALLMENTS_KEY,
  type InstallmentScheme,
  type InstallmentsConfig,
  type InstallmentStatus,
  parseCostsConfig,
  parseInstallmentsConfig,
  parsePaymentsConfig,
  PAYMENTS_KEY,
  type PaymentsConfig,
} from '@/lib/finance/model';
import { log } from '@/lib/log';
import { readXpayConfig } from '@/lib/payments/xpay-client';
import { createServerSupabase } from '@/lib/supabase/server';

/** النماذج المتاحة لولي الأمر الآن (فارغة إن كان التقسيط مغلقًا). القاعدة تتحقق مرة أخرى عند الاشتراك. */
export async function getAvailableSchemes(): Promise<InstallmentScheme[]> {
  const supabase = await createServerSupabase();
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('available_installment_schemes');
  if (error) {
    log.error('available_installment_schemes failed', { code: error.code });
    return [];
  }
  return data.map((s) => ({
    id: s.id,
    name: s.name,
    percents: s.percents.map(Number),
    intervalDays: s.interval_days,
    isActive: true,
  }));
}

export type FinanceAdminView = {
  installments: InstallmentsConfig;
  payments: PaymentsConfig;
  costs: CostsConfig;
  schemes: InstallmentScheme[];
  /** هل مفاتيح XPay السرية موجودة في بيئة الخادم؟ (لا تُعرض القيم). */
  gateway: { secretKey: boolean; webhookSecret: boolean };
};

/** كل ما تعرضه صفحة المال للإداري (يقرأ بجلسته: التكلفة والنماذج خاصة بالإداريين عبر RLS). */
export async function getFinanceAdminView(): Promise<FinanceAdminView | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const [settingsRes, schemesRes] = await Promise.all([
    supabase
      .from('site_settings')
      .select('key, value')
      .in('key', [INSTALLMENTS_KEY, PAYMENTS_KEY, COSTS_KEY]),
    supabase
      .from('installment_schemes')
      .select('id, name, percents, interval_days, is_active')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
  ]);
  if (settingsRes.error || schemesRes.error) return null;
  const get = (k: string) => settingsRes.data.find((r) => r.key === k)?.value;
  return {
    installments: parseInstallmentsConfig(get(INSTALLMENTS_KEY)),
    payments: parsePaymentsConfig(get(PAYMENTS_KEY)),
    costs: parseCostsConfig(get(COSTS_KEY)),
    schemes: schemesRes.data.map((s) => ({
      id: s.id,
      name: s.name,
      percents: s.percents.map(Number),
      intervalDays: s.interval_days,
      isActive: s.is_active,
    })),
    gateway: {
      secretKey: Boolean(process.env.XPAY_SECRET_KEY),
      webhookSecret: Boolean(process.env.XPAY_WEBHOOK_SECRET),
    },
  };
}

export type InstallmentRow = {
  id: string;
  seq: number;
  amount: number;
  dueOn: string;
  status: InstallmentStatus;
  paymentMethod: string | null;
  paidAt: string | null;
};

/** أقساط اشتراك واحد مرتبة (RLS: لصاحبه أو لمن يملك صلاحية الدفع/الاشتراكات). */
export async function getEnrollmentInstallments(
  enrollmentId: string,
): Promise<InstallmentRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('enrollment_installments')
    .select('id, seq, amount, due_on, status, payment_method, paid_at')
    .eq('enrollment_id', enrollmentId)
    .order('seq', { ascending: true });
  if (error) return null;
  return data.map(toRow);
}

function toRow(d: {
  id: string;
  seq: number;
  amount: number | string;
  due_on: string;
  status: string;
  payment_method: string | null;
  paid_at: string | null;
}): InstallmentRow {
  return {
    id: d.id,
    seq: d.seq,
    amount: Number(d.amount),
    dueOn: d.due_on,
    status: d.status as InstallmentStatus,
    paymentMethod: d.payment_method,
    paidAt: d.paid_at,
  };
}

export type AdminInstallmentRow = InstallmentRow & {
  enrollmentId: string;
  guardianName: string;
  childName: string;
  planName: string;
  /** رابط مؤقت للإيصال لصفوف «قيد المراجعة» فقط. */
  receiptUrl: string | null;
};

/** أقساط لاحقة تحتاج الإدارة: قيد المراجعة، ثم المتأخرة. (القسط الأول يمر بمسار الاشتراك.) */
export async function getAdminInstallmentQueue(
  today: string,
): Promise<{ awaiting: AdminInstallmentRow[]; overdue: AdminInstallmentRow[] } | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('enrollment_installments')
    .select(
      'id, seq, amount, due_on, status, payment_method, paid_at, receipt_path, enrollment_id, enrollments!inner(status, child_profiles(full_name), program_plans(name), guardian:user_profiles!enrollments_guardian_id_fkey(full_name))',
    )
    .gt('seq', 1)
    .or(`status.eq.awaiting_verification,and(status.eq.pending,due_on.lt.${today})`)
    .in('enrollments.status', ['active', 'paused'])
    .order('due_on', { ascending: true })
    .limit(200);
  if (error) return null;

  const rows = await Promise.all(
    data.map(async (d): Promise<AdminInstallmentRow> => {
      let receiptUrl: string | null = null;
      if (d.status === 'awaiting_verification' && d.receipt_path) {
        const signed = await supabase.storage.from('receipts').createSignedUrl(d.receipt_path, 300);
        receiptUrl = signed.data?.signedUrl ?? null;
      }
      return {
        ...toRow(d),
        enrollmentId: d.enrollment_id,
        guardianName: d.enrollments?.guardian?.full_name ?? '',
        childName: d.enrollments?.child_profiles?.full_name ?? '',
        planName: d.enrollments?.program_plans?.name ?? '',
        receiptUrl,
      };
    }),
  );
  return {
    awaiting: rows.filter((r) => r.status === 'awaiting_verification'),
    overdue: rows.filter((r) => r.status === 'pending'),
  };
}

export type PlanPriceRow = {
  id: string;
  programName: string;
  name: string;
  sessionsCount: number;
  priceTotal: number;
  isActive: boolean;
};

/** كل الخطط بأسعارها (لحساب الهامش وعرض أثر الأقساط على المبلغ). */
export async function getPlanPrices(): Promise<PlanPriceRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('program_plans')
    .select('id, name, sessions_count, price_total, is_active, programs(name)')
    .order('sessions_count', { ascending: true });
  if (error) return null;
  return data.map((p) => ({
    id: p.id,
    programName: p.programs?.name ?? '',
    name: p.name,
    sessionsCount: p.sessions_count,
    priceTotal: Number(p.price_total),
    isActive: p.is_active,
  }));
}

/** بوابة الدفع متاحة لولي الأمر: المزوّد xpay في الإعدادات العامة ومفاتيح البيئة موجودة. */
export async function getGatewayAvailability(): Promise<{
  available: boolean;
  methods: PaymentsConfig['methods'];
}> {
  const supabase = await createServerSupabase();
  if (!supabase) return { available: false, methods: [] };
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', PAYMENTS_KEY)
    .maybeSingle();
  if (error) return { available: false, methods: [] };
  const cfg = parsePaymentsConfig(data?.value);
  return {
    available: cfg.provider === 'xpay' && readXpayConfig() !== null && cfg.methods.length > 0,
    methods: cfg.methods,
  };
}
