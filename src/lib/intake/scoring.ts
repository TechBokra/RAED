import { INTAKE_DOMAINS, type IntakeDomain, PARENT_ITEMS } from './questionnaire';

export type DomainBand = 'needs_support' | 'developing' | 'strong';

export type DomainScore = { domain: IntakeDomain; average: number; band: DomainBand };

export const BAND_LABELS: Record<DomainBand, string> = {
  needs_support: 'يحتاج دعمًا',
  developing: 'في نمو',
  strong: 'نقطة قوة',
};

/** متوسط تقدير كل محور (من 1 إلى 4). البنود غير المجابة لا تُحتسب؛ محور بلا إجابات يُهمل. */
export function scoreParentRatings(ratings: Readonly<Record<string, number>>): DomainScore[] {
  const out: DomainScore[] = [];
  for (const domain of INTAKE_DOMAINS) {
    const values = PARENT_ITEMS.filter((i) => i.domain === domain)
      .map((i) => ratings[i.id])
      .filter((v): v is number => typeof v === 'number' && v >= 1 && v <= 4);
    if (values.length === 0) continue;
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    const rounded = Math.round(average * 100) / 100;
    out.push({
      domain,
      average: rounded,
      band: rounded < 2 ? 'needs_support' : rounded < 3 ? 'developing' : 'strong',
    });
  }
  return out;
}

/** أقل محورين تقديرًا كاقتراح بداية (للمدرب والإدارة فقط). عند التساوي يُحافظ على ترتيب المحاور. */
export function suggestStartDomains(scores: readonly DomainScore[], count = 2): IntakeDomain[] {
  return [...scores]
    .sort((a, b) => a.average - b.average)
    .slice(0, count)
    .map((s) => s.domain);
}

/** يستخرج التقديرات الرقمية فقط من قيمة jsonb مجهولة الشكل (أي شكل آخر يعطي {}). */
export function toRatings(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(value)) if (typeof v === 'number') out[k] = v;
  return out;
}
