import { z } from 'zod';

import { DOMAIN_LABELS } from '@/lib/labels';

/**
 * سرية المراهق: مصدر واحد للأرقام والنصوص.
 *
 * ولي الأمر يتابع المراهق دائمًا (الحضور والتقارير والنقاط والتقدّم)، لكنه لا يرى إجابات المراهق الشخصية
 * في مجالات تُضبط من اللوحة (افتراضيًا: النفسي والاجتماعي والديني) بعد حد عمري يُضبط من اللوحة (افتراضيًا 13)؛
 * يرى منها «أُنجز + النقاط» فقط. المدرب والإدارة لا يتأثران. الإعداد عام القراءة ليُعرض للمراهق ولولي الأمر بالنص نفسه.
 * التحقق مكرَّر في القاعدة (`admin_set_policy_setting`) وهذا الملف يطابقه.
 */

export const TEEN_PRIVACY_KEY = 'privacy.teen';
export const TEEN_MIN_AGE = 10;
export const TEEN_MAX_AGE = 18;

const ALL_DOMAINS = ['psychological', 'social', 'religious', 'health', 'personal'] as const;
export type TeenDomain = (typeof ALL_DOMAINS)[number];

export type TeenPrivacyConfig = { enabled: boolean; fromAge: number; domains: TeenDomain[] };

export const DEFAULT_TEEN_PRIVACY: TeenPrivacyConfig = {
  enabled: true,
  fromAge: 13,
  domains: ['psychological', 'social', 'religious'],
};

/** المجالات بالترتيب نفسه في الشاشة، لكل منها اسمها العربي. */
export const TEEN_DOMAIN_OPTIONS = ALL_DOMAINS.map((value) => ({
  value,
  label: DOMAIN_LABELS[value] ?? value,
}));

const domainEnum = z.enum(ALL_DOMAINS);

const stored = z.object({
  enabled: z.boolean(),
  fromAge: z.number().int().min(TEEN_MIN_AGE).max(TEEN_MAX_AGE),
  domains: z.array(domainEnum),
});

/** يقرأ القيمة المخزَّنة؛ أي تلف يرجع للافتراضي (الأحوط للمراهق: مفعّل). */
export function parseTeenPrivacyConfig(raw: unknown): TeenPrivacyConfig {
  const r = stored.safeParse(raw);
  return r.success ? r.data : DEFAULT_TEEN_PRIVACY;
}

export const teenPrivacyFormSchema = z.object({
  enabled: z.enum(['true', 'false']).transform((v) => v === 'true'),
  fromAge: z.coerce
    .number('العمر: اكتب رقمًا')
    .int('العمر: رقم صحيح')
    .min(TEEN_MIN_AGE, `العمر: لا يقل عن ${TEEN_MIN_AGE}`)
    .max(TEEN_MAX_AGE, `العمر: لا يزيد على ${TEEN_MAX_AGE}`),
  domains: z.array(domainEnum, 'المجالات غير صالحة'),
});

function domainsText(domains: readonly TeenDomain[]): string {
  const names = domains.map((d) => DOMAIN_LABELS[d] ?? d);
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join('، ')} و${names[names.length - 1]}`;
}

/** هل تنطبق السرية الآن على هذا العمر؟ */
export function teenPrivacyApplies(config: TeenPrivacyConfig, age: number | null): boolean {
  return config.enabled && config.domains.length > 0 && age !== null && age >= config.fromAge;
}

/** نص للمراهق (شاشة «ما الذي يراه ولي أمرك»). صادق بشأن استثناء السلامة. */
export function teenNoticeForTeen(config: TeenPrivacyConfig): {
  sees: string[];
  hidden: string[];
  safety: string;
} {
  const sees = [
    'حضورك لجلساتك وأهدافها وتقارير مدربك عنها',
    'نقاطك وشاراتك وسلسلة أيامك',
    'تقاريرك الأسبوعية',
  ];
  const hidden =
    config.enabled && config.domains.length > 0
      ? [
          `إجاباتك الشخصية في مجالات ${domainsText(config.domains)}: يرى فقط أنك أنجزتها ونقاطك عليها`,
        ]
      : [];
  return {
    sees,
    hidden,
    safety:
      'مدربك يرى إجاباتك ليساعدك. وإن ظهر ما يهدد سلامتك فالأولوية لحمايتك، وتتصرف الإدارة وفق بروتوكول حماية الطفل المعلن في الموقع، ولا نَعِد بالسرية في هذه الحالة وحدها.',
  };
}

/** نص لولي الأمر. لا وعد بشيء بشأن إبلاغه في حالات الخطر (يحدده البروتوكول). */
export function teenNoticeForGuardian(config: TeenPrivacyConfig): string {
  return `لحماية ثقة المراهق، لا تظهر لكم إجاباته الشخصية في مجالات ${domainsText(config.domains)} بعد سن ${config.fromAge}؛ تظهر لكم «أُنجز» ونقاطه. وكل ما عدا ذلك يبقى مرئيًا لكم: الحضور والتقارير والتقدّم. وإن ظهر ما يهدد سلامته فللمنصة بروتوكول حماية معلن.`;
}
