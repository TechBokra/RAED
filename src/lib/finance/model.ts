import { z } from 'zod';

/**
 * نموذج المال: إعدادات الأقساط، تكلفة المدرب والمشرف، تهيئة بوابة الدفع، ونماذج التقسيط.
 *
 * كلها قيم تجارية يعدّلها المالك من اللوحة (لا من الكود)، وتُخزَّن في `site_settings`:
 * - `installments.config` و`payments.config` عامة القراءة (قيم غير حساسة).
 * - `finance.costs` خاصة بالإداريين (أجر المدرب والمشرف لا يظهر لولي الأمر ولا للزائر).
 * التحقق نفسه مكرَّر في القاعدة (`admin_set_finance_setting`)، وهذا الملف يطابقه ويوفّر الافتراضيات.
 */

export const INSTALLMENTS_KEY = 'installments.config';
export const PAYMENTS_KEY = 'payments.config';
export const COSTS_KEY = 'finance.costs';

// ── الأقساط ───────────────────────────────────────────────────

export type InstallmentsConfig = {
  /** هل يُعرض على ولي الأمر خيار الدفع على أقساط؟ مغلق افتراضيًا (يفتحه المالك). */
  enabled: boolean;
  /** أيام السماح بعد موعد القسط قبل الإيقاف التلقائي (إن فُعّل). */
  graceDays: number;
  /** قبل كم يومًا يُذكَّر ولي الأمر بالقسط القادم. */
  remindDaysBefore: number;
  /** هل يُوقَف الاشتراك تلقائيًا بعد انقضاء المهلة؟ مغلق افتراضيًا. */
  autoPause: boolean;
};

export const DEFAULT_INSTALLMENTS: InstallmentsConfig = {
  enabled: false,
  graceDays: 7,
  remindDaysBefore: 3,
  autoPause: false,
};

const intIn = (min: number, max: number, label: string) =>
  z.coerce
    .number(`${label}: اكتب رقمًا`)
    .int(`${label}: رقم صحيح`)
    .min(min, `${label}: لا يقل عن ${min}`)
    .max(max, `${label}: لا يزيد على ${max}`);

const storedInstallments = z.object({
  enabled: z.boolean(),
  graceDays: z.number().int().min(0).max(60),
  remindDaysBefore: z.number().int().min(0).max(30),
  autoPause: z.boolean(),
});

export const installmentsFormSchema = z.object({
  enabled: z.enum(['true', 'false']).transform((v) => v === 'true'),
  graceDays: intIn(0, 60, 'مهلة التأخير (أيام)'),
  remindDaysBefore: intIn(0, 30, 'التذكير قبل الاستحقاق (أيام)'),
  autoPause: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export function parseInstallmentsConfig(raw: unknown): InstallmentsConfig {
  const parsed = storedInstallments.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_INSTALLMENTS;
}

// ── تكلفة المدرب والمشرف ──────────────────────────────────────

export type CostsConfig = {
  /** أجر المدرب للجلسة الواحدة (جنيه). */
  trainerSessionRate: number;
  /** تكلفة الإشراف للجلسة الواحدة (جنيه). */
  supervisorSessionRate: number;
};

/**
 * تقدير مبدئي للتجربة فقط (يعدّله المالك من اللوحة). مصدر الاقتراح: docs/finance-benchmarks.md.
 */
export const DEFAULT_COSTS: CostsConfig = { trainerSessionRate: 100, supervisorSessionRate: 50 };

const storedCosts = z.object({
  trainerSessionRate: z.number().min(0).max(100_000),
  supervisorSessionRate: z.number().min(0).max(100_000),
});

export const costsFormSchema = z.object({
  trainerSessionRate: z.coerce
    .number('أجر المدرب: اكتب رقمًا')
    .min(0, 'أجر المدرب لا يكون سالبًا')
    .max(100_000, 'القيمة كبيرة جدًا'),
  supervisorSessionRate: z.coerce
    .number('تكلفة الإشراف: اكتب رقمًا')
    .min(0, 'تكلفة الإشراف لا تكون سالبة')
    .max(100_000, 'القيمة كبيرة جدًا'),
});

export function parseCostsConfig(raw: unknown): CostsConfig {
  const parsed = storedCosts.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_COSTS;
}

/** هامش الخطة: السعر بعد طرح أجر المدرب والإشراف لكل جلساتها. */
export function planMargin(
  priceTotal: number,
  sessionsCount: number,
  costs: CostsConfig,
): { cost: number; margin: number; marginPct: number } {
  const cost = sessionsCount * (costs.trainerSessionRate + costs.supervisorSessionRate);
  const margin = priceTotal - cost;
  return {
    cost,
    margin,
    marginPct: priceTotal > 0 ? Math.round((margin / priceTotal) * 1000) / 10 : 0,
  };
}

// ── بوابة الدفع (XPay) ────────────────────────────────────────

export const GATEWAY_METHODS = ['card', 'fawry', 'valu', 'apple_pay'] as const;
export type GatewayMethod = (typeof GATEWAY_METHODS)[number];

export const GATEWAY_METHOD_LABELS: Record<GatewayMethod, string> = {
  card: 'بطاقة بنكية',
  fawry: 'فوري',
  valu: 'فاليو (تقسيط)',
  apple_pay: 'Apple Pay',
};

export type PaymentsConfig = {
  /** `manual` = تحويل وإيصال (الوضع الحالي)، `xpay` = بوابة (لا تُفعَّل قبل جاهزية المنصة). */
  provider: 'manual' | 'xpay';
  /** طرق البوابة المتاحة لولي الأمر حين يكون المزوّد xpay (XPay تتولى التقسيط عبر فاليو). */
  methods: GatewayMethod[];
};

export const DEFAULT_PAYMENTS: PaymentsConfig = { provider: 'manual', methods: ['card'] };

const storedPayments = z.object({
  provider: z.enum(['manual', 'xpay']),
  methods: z.array(z.enum(GATEWAY_METHODS)),
});

export const paymentsFormSchema = z.object({
  provider: z.enum(['manual', 'xpay'], 'اختر مزوّد الدفع'),
  methods: z.array(z.enum(GATEWAY_METHODS)).default([]),
});

export function parsePaymentsConfig(raw: unknown): PaymentsConfig {
  const parsed = storedPayments.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_PAYMENTS;
}

// ── نماذج التقسيط ─────────────────────────────────────────────

export type InstallmentScheme = {
  id: string;
  name: string;
  percents: number[];
  intervalDays: number;
  isActive: boolean;
};

/** «40, 30, 30» أو «40/30/30» → [40,30,30]. */
export function parsePercents(text: string): number[] | null {
  const parts = text
    .split(/[\s,/،-]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 6) return null;
  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n <= 0 || n >= 100)) return null;
  const sum = Math.round(nums.reduce((a, b) => a + b, 0) * 100) / 100;
  return sum === 100 ? nums : null;
}

export const schemeFormSchema = z.object({
  name: z.string().trim().min(2, 'اسم النموذج قصير').max(60, 'اسم النموذج طويل'),
  percents: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const p = parsePercents(v);
      if (!p) {
        ctx.addIssue({
          code: 'custom',
          message: 'اكتب 2–6 نسب مجموعها 100 تمامًا، مثل: 40 30 30',
        });
        return z.NEVER;
      }
      return p;
    }),
  intervalDays: intIn(7, 120, 'الفاصل بين الأقساط (أيام)'),
});

export const schemeActiveSchema = z.object({
  id: z.uuid('نموذج غير صالح'),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export type InstallmentPart = { seq: number; amount: number; dueOffsetDays: number };

/** يطابق `split_installments` في القاعدة: كل قسط بنسبته مقرَّبًا لقرشين، والأخير يمتص الفرق. */
export function splitInstallments(
  total: number,
  percents: readonly number[],
  intervalDays: number,
): InstallmentPart[] {
  const cents = Math.round(total * 100);
  let acc = 0;
  return percents.map((p, i) => {
    const isLast = i === percents.length - 1;
    const c = isLast ? cents - acc : Math.round((cents * p) / 100);
    acc += c;
    return { seq: i + 1, amount: c / 100, dueOffsetDays: i * intervalDays };
  });
}

// ── حالات الأقساط ─────────────────────────────────────────────

export type InstallmentStatus = 'pending' | 'awaiting_verification' | 'paid' | 'cancelled';

export const INSTALLMENT_STATUS_LABELS: Record<InstallmentStatus, string> = {
  pending: 'بانتظار الدفع',
  awaiting_verification: 'الإيصال قيد المراجعة',
  paid: 'مدفوع',
  cancelled: 'مُلغى',
};

/** متأخر = معلّق وتجاوز موعده (يوم الموعد نفسه ليس تأخرًا). التاريخان بصيغة YYYY-MM-DD بتوقيت القاهرة. */
export function isOverdue(status: InstallmentStatus, dueOn: string, today: string): boolean {
  return status === 'pending' && dueOn < today;
}
