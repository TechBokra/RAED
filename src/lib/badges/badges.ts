import { z } from 'zod';

import { DOMAIN_LABELS } from '@/lib/labels';

/** أنواع قواعد منح الشارة التي تفهمها دالة القاعدة `evaluate_badges`. */
export const BADGE_RULE_TYPES = [
  { id: 'challenges_completed', label: 'إتمام عدد من التحديات اليومية' },
  { id: 'correct_streak', label: 'سلسلة إجابات صحيحة متتالية' },
  { id: 'domain_challenges', label: 'إتمام تحديات في محور معيّن' },
] as const;

export const BADGE_DOMAINS = [
  'psychological',
  'social',
  'religious',
  'health',
  'personal',
] as const;

export type BadgeRule =
  | { type: 'challenges_completed'; count: number }
  | { type: 'correct_streak'; count: number }
  | { type: 'domain_challenges'; domain: (typeof BADGE_DOMAINS)[number]; count: number };

export const badgeFormSchema = z
  .object({
    id: z.uuid('شارة غير صالحة').optional(),
    name: z.string().trim().min(2, 'اكتب اسم الشارة').max(80, 'الاسم طويل (80 حرفًا)'),
    description: z
      .string()
      .trim()
      .max(300, 'الوصف طويل (300 حرف)')
      .transform((v) => (v === '' ? null : v)),
    ruleType: z.enum(
      ['challenges_completed', 'correct_streak', 'domain_challenges'],
      'اختر نوع القاعدة',
    ),
    domain: z.string().trim().default(''),
    count: z.coerce
      .number('اكتب عددًا')
      .int('العدد رقم صحيح')
      .min(1, 'العدد 1 على الأقل')
      .max(9999, 'العدد كبير (9999 كحد أقصى)'),
  })
  .superRefine((v, ctx) => {
    if (
      v.ruleType === 'domain_challenges' &&
      !(BADGE_DOMAINS as readonly string[]).includes(v.domain)
    ) {
      ctx.addIssue({ code: 'custom', path: ['domain'], message: 'اختر المحور' });
    }
  });

export type BadgeFormValues = z.infer<typeof badgeFormSchema>;

/** يبني قاعدة القاعدة (jsonb) من مدخلات النموذج؛ المحور يدخل فقط في قاعدة المحور. */
export function buildBadgeRule(
  v: Pick<BadgeFormValues, 'ruleType' | 'domain' | 'count'>,
): BadgeRule {
  if (v.ruleType === 'domain_challenges') {
    const domain = BADGE_DOMAINS.find((d) => d === v.domain);
    if (domain) return { type: 'domain_challenges', domain, count: v.count };
  }
  if (v.ruleType === 'correct_streak') return { type: 'correct_streak', count: v.count };
  return { type: 'challenges_completed', count: v.count };
}

/** وصف عربي مقروء للقاعدة، يظهر في لوحة الإدارة. */
export function describeBadgeRule(rule: unknown): string {
  if (typeof rule !== 'object' || rule === null) return 'قاعدة غير معروفة';
  const r = rule as { type?: unknown; count?: unknown; domain?: unknown };
  const count = typeof r.count === 'number' ? r.count : null;
  if (count === null) return 'قاعدة غير معروفة';
  switch (r.type) {
    case 'challenges_completed':
      return `إتمام ${count} من التحديات`;
    case 'correct_streak':
      return `${count} إجابات صحيحة متتالية`;
    case 'domain_challenges': {
      const domain = typeof r.domain === 'string' ? (DOMAIN_LABELS[r.domain] ?? r.domain) : '؟';
      return `إتمام ${count} من التحديات في المحور ${domain}`;
    }
    default:
      return 'قاعدة غير معروفة';
  }
}

/** رمز لاتيني فريد قصير للشارة الجديدة (الأسماء العربية لا تُترجم لرمز). */
export function newBadgeCode(random: () => string = () => crypto.randomUUID()): string {
  return `badge_${random().replaceAll('-', '').slice(0, 10)}`;
}
