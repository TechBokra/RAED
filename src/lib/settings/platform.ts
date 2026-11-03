import { z } from 'zod';

import { normalizePhone, PHONE_ERROR } from '@/lib/phone';

/**
 * إعدادات المنصة التي يملك المالك تعديلها من لوحة التحكم (لا من الكود):
 * رقم واتساب الرسمي، وقيم سياسات الاسترداد والاحتفاظ والغياب التي تُبنى عليها الصفحات القانونية.
 *
 * التخزين في `site_settings` (عامة القراءة): مفتاح `contact.whatsapp` (نص أرقام دولية)
 * ومفتاح `policy.values` (كائن). غياب أي قيمة أو فسادها يرجع إلى الافتراضي المثالي أدناه،
 * فلا تنكسر الصفحات العامة أبدًا.
 *
 * ما تفرضه القاعدة فعلًا (٢٤ ساعة لتأجيل الجلسة، طلبان للاشتراك) ثابت في الشروط ولا يُعدَّل هنا،
 * حتى لا يخالف النص ما يطبّقه النظام.
 */

export const CONTACT_KEY = 'contact.whatsapp';
export const POLICY_KEY = 'policy.values';

export type PolicyValues = {
  /** أيام الاسترداد الكامل بعد انعقاد أول جلسة (الجلسة الأولى تجربة). */
  refundFullDays: number;
  /** أيام عمل المراجعة المعلنة لطلب الاسترداد. */
  refundProcessingDays: number;
  /** أشهر الاحتفاظ ببيانات الحساب بعد إغلاقه. */
  retentionAccountMonths: number;
  /** سنوات الاحتفاظ بالسجلات المالية (الإيصالات والمدفوعات). */
  retentionFinancialYears: number;
  /** أشهر الاحتفاظ بطلبات انضمام المدربين المرفوضة. */
  retentionApplicantMonths: number;
  /** هل تُحتسب الجلسة منعقدة إذا غاب الطالب دون إلغاء قبل موعدها بـ٢٤ ساعة؟ */
  noShowCounts: boolean;
};

export type PlatformSettings = PolicyValues & {
  /** رقم واتساب الرسمي أرقامًا دولية (201xxxxxxxxx)، أو null. */
  whatsapp: string | null;
};

/** النموذج المعتمد افتراضيًا (قابل للتعديل من الإعدادات؛ مراجعته القانونية قبل الإطلاق في docs/legal-review.md). */
export const DEFAULT_POLICY: PolicyValues = {
  refundFullDays: 7,
  refundProcessingDays: 7,
  retentionAccountMonths: 12,
  retentionFinancialYears: 5,
  retentionApplicantMonths: 12,
  noShowCounts: true,
};

const int = (min: number, max: number, label: string) =>
  z.coerce
    .number(`${label}: اكتب رقمًا`)
    .int(`${label}: رقم صحيح`)
    .min(min, `${label}: لا يقل عن ${min}`)
    .max(max, `${label}: لا يزيد على ${max}`);

/** نموذج التعديل من لوحة التحكم (قيم FormData نصية). */
export const platformSettingsFormSchema = z.object({
  whatsapp: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return null;
      const n = normalizePhone(v);
      if (!n) ctx.addIssue({ code: 'custom', message: PHONE_ERROR });
      return n;
    }),
  refundFullDays: int(0, 30, 'أيام الاسترداد الكامل'),
  refundProcessingDays: int(1, 30, 'أيام مراجعة الاسترداد'),
  retentionAccountMonths: int(1, 60, 'احتفاظ الحسابات (أشهر)'),
  retentionFinancialYears: int(1, 15, 'احتفاظ السجلات المالية (سنوات)'),
  retentionApplicantMonths: int(1, 60, 'احتفاظ طلبات المدربين (أشهر)'),
  noShowCounts: z.enum(['true', 'false'], 'اختر قاعدة الغياب').transform((v) => v === 'true'),
});

const storedPolicySchema = z.object({
  refundFullDays: z.number().int().min(0).max(30),
  refundProcessingDays: z.number().int().min(1).max(30),
  retentionAccountMonths: z.number().int().min(1).max(60),
  retentionFinancialYears: z.number().int().min(1).max(15),
  retentionApplicantMonths: z.number().int().min(1).max(60),
  noShowCounts: z.boolean(),
});

/** يبني الإعدادات من صفوف `site_settings` (أو أي قيم خام)، مع الرجوع للافتراضي عند الغياب/الفساد. */
export function parsePlatformSettings(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
): PlatformSettings {
  const get = (k: string) => rows.find((r) => r.key === k)?.value;
  const rawWhats = get(CONTACT_KEY);
  const whatsapp = typeof rawWhats === 'string' ? normalizePhone(rawWhats) : null;
  const stored = storedPolicySchema.safeParse(get(POLICY_KEY));
  return { whatsapp, ...(stored.success ? stored.data : DEFAULT_POLICY) };
}

// ── نصوص المدد بالعربية الصحيحة (مفرد/مثنى/جمع) ─────────────────────

const arNumber = new Intl.NumberFormat('ar-EG');

function counted(n: number, one: string, two: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n === 2) return two;
  return `${arNumber.format(n)} ${n <= 10 ? few : many}`;
}

export const days = (n: number) => counted(n, 'يوم واحد', 'يومين', 'أيام', 'يومًا');
export const months = (n: number) => counted(n, 'شهر واحد', 'شهرين', 'أشهر', 'شهرًا');
export const years = (n: number) => counted(n, 'سنة واحدة', 'سنتين', 'سنوات', 'سنة');

/** قيم تُستبدل في نصوص المستندات القانونية (`{{token}}`). */
export function policyTokens(p: PolicyValues): Record<string, string> {
  return {
    refundFullDays: days(p.refundFullDays),
    refundProcessingDays: days(p.refundProcessingDays),
    retentionAccount: months(p.retentionAccountMonths),
    retentionFinancial: years(p.retentionFinancialYears),
    retentionApplicant: months(p.retentionApplicantMonths),
    noShowRule: p.noShowCounts
      ? 'إذا غاب الطالب عن جلسته دون إلغاء قبل موعدها بأربع وعشرين ساعة على الأقل، فتُحتسب الجلسة منعقدة ولا تُعوَّض.'
      : 'إذا غاب الطالب عن جلسته دون إلغاء قبل موعدها بأربع وعشرين ساعة على الأقل، فلا تُحتسب منعقدة وتُعاد جدولتها مرة واحدة بالتنسيق مع الإدارة.',
  };
}

/** عرض الرقم الدولي للقراءة (+20 111 160 6577). */
export function formatInternational(digits: string): string {
  return `+${digits}`;
}
