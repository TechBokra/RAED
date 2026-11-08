import { z } from 'zod';

import { DOMAIN_LABELS } from '@/lib/labels';

/** أنواع قواعد منح الشارة التي تفهمها دالة القاعدة `evaluate_badges`. */
export const BADGE_RULE_TYPES = [
  { id: 'challenges_completed', label: 'إتمام عدد من التحديات اليومية' },
  { id: 'correct_streak', label: 'سلسلة إجابات صحيحة متتالية' },
  { id: 'domain_challenges', label: 'إتمام تحديات في محور معيّن' },
  { id: 'weekly_goal_streak', label: 'تحقيق الهدف الأسبوعي أسابيع متتالية' },
  { id: 'sessions_attended', label: 'حضور عدد من الجلسات' },
  { id: 'domain_sessions_completed', label: 'حضور جلسات في محور معيّن' },
  { id: 'missions_done', label: 'إتمام مهام التطبيق' },
  { id: 'reviews_done', label: 'إتمام المراجعات' },
  { id: 'feedback_given', label: 'تقييم عدد من الجلسات' },
  { id: 'season_activities', label: 'إتمام أنشطة خلال موسم' },
] as const;

export type BadgeRuleType = (typeof BADGE_RULE_TYPES)[number]['id'];

const BADGE_RULE_IDS = BADGE_RULE_TYPES.map((t) => t.id) as [BadgeRuleType, ...BadgeRuleType[]];

/** أنواع القواعد التي تتطلب اختيار محور. */
export const DOMAIN_RULE_TYPES: readonly BadgeRuleType[] = [
  'domain_challenges',
  'domain_sessions_completed',
];

export const BADGE_DOMAINS = [
  'psychological',
  'social',
  'religious',
  'health',
  'personal',
] as const;

export type BadgeRule =
  | {
      type: 'domain_challenges' | 'domain_sessions_completed';
      domain: (typeof BADGE_DOMAINS)[number];
      count: number;
    }
  | { type: 'season_activities'; season: string; count: number }
  | {
      type: Exclude<
        BadgeRuleType,
        'domain_challenges' | 'domain_sessions_completed' | 'season_activities'
      >;
      count: number;
    };

export const badgeFormSchema = z
  .object({
    id: z.uuid('شارة غير صالحة').optional(),
    name: z.string().trim().min(2, 'اكتب اسم الشارة').max(80, 'الاسم طويل (80 حرفًا)'),
    description: z
      .string()
      .trim()
      .max(300, 'الوصف طويل (300 حرف)')
      .transform((v) => (v === '' ? null : v)),
    ruleType: z.enum(BADGE_RULE_IDS, 'اختر نوع القاعدة'),
    domain: z.string().trim().default(''),
    season: z.string().trim().default(''),
    count: z.coerce
      .number('اكتب عددًا')
      .int('العدد رقم صحيح')
      .min(1, 'العدد 1 على الأقل')
      .max(9999, 'العدد كبير (9999 كحد أقصى)'),
  })
  .superRefine((v, ctx) => {
    if (v.ruleType === 'season_activities' && !z.uuid().safeParse(v.season).success) {
      ctx.addIssue({ code: 'custom', path: ['season'], message: 'اختر الموسم' });
    }
    if (
      DOMAIN_RULE_TYPES.includes(v.ruleType) &&
      !(BADGE_DOMAINS as readonly string[]).includes(v.domain)
    ) {
      ctx.addIssue({ code: 'custom', path: ['domain'], message: 'اختر المحور' });
    }
  });

export type BadgeFormValues = z.infer<typeof badgeFormSchema>;

/** يبني قاعدة القاعدة (jsonb) من مدخلات النموذج؛ المحور يدخل فقط في قاعدة المحور. */
export function buildBadgeRule(
  v: Pick<BadgeFormValues, 'ruleType' | 'domain' | 'count'> & { season?: string },
): BadgeRule {
  if (v.ruleType === 'season_activities') {
    return { type: 'season_activities', season: v.season ?? '', count: v.count };
  }
  if (v.ruleType === 'domain_challenges' || v.ruleType === 'domain_sessions_completed') {
    const domain = BADGE_DOMAINS.find((d) => d === v.domain);
    if (domain) return { type: v.ruleType, domain, count: v.count };
    return { type: 'challenges_completed', count: v.count };
  }
  return { type: v.ruleType, count: v.count };
}

/** وصف عربي مقروء للقاعدة، يظهر في لوحة الإدارة. */
export function describeBadgeRule(
  rule: unknown,
  seasonNames: ReadonlyMap<string, string> = new Map(),
): string {
  if (typeof rule !== 'object' || rule === null) return 'قاعدة غير معروفة';
  const r = rule as { type?: unknown; count?: unknown; domain?: unknown; season?: unknown };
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
    case 'domain_sessions_completed': {
      const domain = typeof r.domain === 'string' ? (DOMAIN_LABELS[r.domain] ?? r.domain) : '؟';
      return `حضور ${count} من الجلسات في المحور ${domain}`;
    }
    case 'weekly_goal_streak':
      return `تحقيق الهدف الأسبوعي ${count} أسابيع متتالية`;
    case 'sessions_attended':
      return `حضور ${count} من الجلسات`;
    case 'missions_done':
      return `إتمام ${count} من مهام التطبيق`;
    case 'reviews_done':
      return `إتمام ${count} من المراجعات`;
    case 'feedback_given':
      return `تقييم ${count} من الجلسات`;
    case 'season_activities': {
      const name = typeof r.season === 'string' ? seasonNames.get(r.season) : undefined;
      return `إتمام ${count} من الأنشطة خلال موسم ${name ?? 'محذوف أو غير معروف'}`;
    }
    default:
      return 'قاعدة غير معروفة';
  }
}

/** رمز لاتيني فريد قصير للشارة الجديدة (الأسماء العربية لا تُترجم لرمز). */
export function newBadgeCode(random: () => string = () => crypto.randomUUID()): string {
  return `badge_${random().replaceAll('-', '').slice(0, 10)}`;
}
