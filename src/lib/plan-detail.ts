import { DOMAIN_LABELS } from '@/lib/labels';
import { type PricedPlan, pricePerSession } from '@/lib/pricing';

/** مدة الجلسة الفردية بالدقائق (ثابت المنتج: هيكل الجلسة 40 دقيقة). */
export const SESSION_MINUTES = 40;

/** جلسة من المنهج المعتمد (الترتيب والمجال فقط: عناوين الجلسات لا تُعرض للزوار لإبقاء المرونة في التكييف). */
export type OutlineSession = { position: number; domain: string };

const DOMAIN_ORDER = ['psychological', 'social', 'religious', 'health', 'personal'] as const;

const DOMAIN_DEFINITE: Record<string, string> = {
  psychological: 'النفسي',
  social: 'الاجتماعي',
  religious: 'الديني',
  health: 'الصحي',
  personal: 'الشخصي',
};

const arabic = new Intl.NumberFormat('ar-EG');
const num = (n: number) => arabic.format(n);

export type DomainCoverage = {
  domain: string;
  label: string;
  count: number;
  firstPosition: number;
};

export type PlanCoverage = {
  domains: DomainCoverage[];
  total: number;
  /** الباقة تغطي كل جلسات المنهج المعتمد. */
  coversAll: boolean;
};

/** ما تغطيه باقة من N جلسة: أول N جلسة من المنهج المعتمد (القاعدة تفرض ذلك عند التفعيل). null بلا منهج. */
export function planCoverage(
  outline: readonly OutlineSession[],
  sessionsCount: number,
): PlanCoverage | null {
  const covered = outline
    .filter((s) => s.position <= sessionsCount)
    .sort((a, b) => a.position - b.position);
  if (covered.length === 0) return null;

  const byDomain = new Map<string, DomainCoverage>();
  for (const s of covered) {
    const cur = byDomain.get(s.domain);
    if (cur) cur.count += 1;
    else {
      byDomain.set(s.domain, {
        domain: s.domain,
        label: DOMAIN_LABELS[s.domain] ?? s.domain,
        count: 1,
        firstPosition: s.position,
      });
    }
  }
  const rank = (d: string) => {
    const i = DOMAIN_ORDER.indexOf(d as (typeof DOMAIN_ORDER)[number]);
    return i === -1 ? DOMAIN_ORDER.length : i;
  };
  return {
    domains: [...byDomain.values()].sort((a, b) => rank(a.domain) - rank(b.domain)),
    total: outline.length,
    coversAll: sessionsCount >= outline.length,
  };
}

/** «٣ أشهر» · «١٨ شهرًا» · «شهر واحد» · «شهران». */
export function formatMonths(n: number): string {
  if (n === 1) return 'شهر واحد';
  if (n === 2) return 'شهران';
  return n <= 10 ? `${num(n)} أشهر` : `${num(n)} شهرًا`;
}

function domainsPhrase(domains: readonly DomainCoverage[]): string {
  const names = domains.map((d) => DOMAIN_DEFINITE[d.domain] ?? d.label);
  if (names.length === DOMAIN_ORDER.length) {
    return `المجالات الخمسة (${names.join(' و')})`;
  }
  if (names.length === 2) return `المجالين ${names.join(' و')}`;
  return `${names.length === 1 ? 'المجال' : 'المجالات'} ${names.join(' و')}`;
}

/** وصف تفصيلي للباقة يُبنى من بياناتها الفعلية: لا ادعاء خارج ما في القاعدة. */
export function describePlan(
  plan: { sessionsCount: number; durationMonths: number },
  coverage: PlanCoverage | null,
): string {
  const base = `${num(plan.sessionsCount)} جلسة فردية، مدة كل جلسة ${num(SESSION_MINUTES)} دقيقة وبواقع جلسة كل أسبوع، على مدى ${formatMonths(plan.durationMonths)} (تشمل المدة الإجازات وتعويض ما يفوت من الجلسات).`;
  if (!coverage) return base;
  const scope = coverage.coversAll
    ? `تشمل المنهج كاملًا: ${domainsPhrase(coverage.domains)}`
    : `تغطي ${domainsPhrase(coverage.domains)}`;
  return `${base} ${scope}.`;
}

/** ما يستفيده الطفل من كل مجال (عبارات عامة بلا عناوين جلسات، فيبقى المنهج قابلًا للتكييف). */
const DOMAIN_BENEFITS: Record<string, string> = {
  psychological: 'ثقة أكبر بالنفس، وفهم مشاعره والتعامل معها بهدوء',
  social: 'مهارات التواصل وبناء الصداقات والتعامل باحترام مع الآخرين',
  religious: 'ترسيخ القيم والأخلاق بأسلوب عملي يناسب عمره',
  health: 'عادات صحية يومية في الغذاء والنوم والعناية بالجسم',
  personal: 'تنظيم الوقت وتحمّل المسؤولية واكتشاف شغفه ومهاراته',
};

/** الاستفادة المتوقعة من الباقة: سطر لكل مجال تغطيه (بترتيب المجالات الثابت). فارغ بلا تغطية. */
export function planBenefits(coverage: PlanCoverage | null): string[] {
  if (!coverage) return [];
  return coverage.domains.flatMap((d) => {
    const text = DOMAIN_BENEFITS[d.domain];
    return text ? [`${DOMAIN_DEFINITE[d.domain] ?? d.label}: ${text}`] : [];
  });
}

/** نسبة توفير سعر الجلسة مقارنة بأقصر باقة (عدد صحيح)، أو null إن لم يكن هناك توفير. */
export function savingPercent(plan: PricedPlan, plans: readonly PricedPlan[]): number | null {
  const base = plans.reduce<PricedPlan | null>(
    (min, p) => (min === null || p.sessionsCount < min.sessionsCount ? p : min),
    null,
  );
  if (!base || base === plan) return null;
  const baseUnit = pricePerSession(base);
  if (baseUnit <= 0) return null;
  const pct = Math.round((1 - pricePerSession(plan) / baseUnit) * 100);
  return pct > 0 ? pct : null;
}

/** المقابل الشهري للسعر الإجمالي (للمقارنة فقط). */
export function monthlyPrice(plan: { priceTotal: number; durationMonths: number }): number {
  return plan.durationMonths > 0 ? Math.round(plan.priceTotal / plan.durationMonths) : 0;
}

/**
 * أي صورة من الصور الثلاث (الأقصر/المتوسطة/الأطول) تخص الباقة، بترتيبها بين باقات فئتها:
 * الأولى دائمًا الأقصر والأخيرة الأطول، والوسطى للباقة الثانية.
 */
export function tierSlotIndex(rank: number, count: number): 0 | 1 | 2 {
  if (count <= 1 || rank <= 0) return 0;
  if (rank >= count - 1) return 2;
  return 1;
}

/**
 * ملاحظة للفئة حين تختلف المجالات بين أقصر باقة وأطولها (مثل 6–9: الأقصر نفسي واجتماعي فقط).
 * شفافية لولي الأمر قبل أن يختار.
 */
export function bandNote(
  plans: readonly { sessionsCount: number }[],
  outline: readonly OutlineSession[],
): string | null {
  if (plans.length < 2 || outline.length === 0) return null;
  const counts = plans.map((p) => p.sessionsCount).sort((a, b) => a - b);
  const shortest = counts[0];
  if (shortest === undefined) return null;
  const inShort = new Set(outline.filter((s) => s.position <= shortest).map((s) => s.domain));
  const later = DOMAIN_ORDER.filter(
    (d) => !inShort.has(d) && outline.some((s) => s.domain === d),
  ).map((d) => ({
    d,
    first: Math.min(...outline.filter((s) => s.domain === d).map((s) => s.position)),
  }));
  if (later.length === 0) return null;
  const from = Math.min(...later.map((l) => l.first));
  const names = later.map((l) => DOMAIN_DEFINITE[l.d] ?? l.d).join(' و');
  return `المجالات ${names} تتوفر في الباقات التي تتجاوز ${num(from - 1)} جلسة.`;
}

/**
 * يحذف الباقات المتطابقة (الاسم وعدد الجلسات والمدة والسعر) ويُبقي الأولى.
 * عند جمع أكثر من فئة عمرية في مجموعة واحدة (أقل من 15) تتكرر الباقات نفسها بعدد الفئات، فيُعرض نسخة واحدة.
 */
export function dedupePlans<
  T extends { name: string; sessionsCount: number; durationMonths: number; priceTotal: number },
>(plans: readonly T[]): T[] {
  const seen = new Set<string>();
  return plans.filter((p) => {
    const key = `${p.name}|${p.sessionsCount}|${p.durationMonths}|${p.priceTotal}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
