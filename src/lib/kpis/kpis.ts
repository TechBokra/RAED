import { z } from 'zod';

/** ناتج دالة القاعدة `admin_kpis`: أعداد ومتوسطات مجمّعة فقط (قياس حي، بلا بيانات شخصية). */
const count = z.number();
const kpiSchema = z.object({
  generated_at: z.string(),
  people: z.object({
    guardians: count,
    guardians_7d: count,
    guardians_30d: count,
    children: count,
    children_30d: count,
  }),
  funnel: z.object({
    guardians: count,
    with_child: count,
    intro: count,
    enrolled: count,
    paid: count,
  }),
  money: z.object({
    confirmed_30d: count,
    confirmed_total: count,
    awaiting: count,
    overdue: count,
  }),
  sessions: z.object({
    completed_30d: count,
    missed_student_30d: count,
    missed_instructor_30d: count,
    cancelled_30d: count,
    upcoming_7d: count,
  }),
  engagement: z.object({ active_children: count, answered_7d: count, answering_7d: count }),
  satisfaction: z.object({
    feedback_30d: count,
    understanding: z.number().nullable(),
    comfort: z.number().nullable(),
    wants_continue: count,
  }),
  ads: z.object({ impressions_30d: count, clicks_30d: count }),
});

export type Kpis = z.infer<typeof kpiSchema>;

/** يتحقق من شكل الناتج؛ null إن لم يطابق (لا نعرض أرقامًا مشكوكًا فيها). */
export function parseKpis(raw: unknown): Kpis | null {
  const parsed = kpiSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** نسبة مئوية صحيحة، أو null حين المقام صفر (لا «٠٪» مضلِّلة). */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export interface FunnelStep {
  key: string;
  label: string;
  value: number;
  /** نسبة الخطوة من التي قبلها (أول خطوة: null). */
  fromPrevious: number | null;
}

/** قمع التحويل: تسجيل ← إضافة طفل ← طلب جلسة تعريفية ← اشتراك ← دفع مؤكد. */
export function funnelSteps(k: Kpis): FunnelStep[] {
  const f = k.funnel;
  const raw = [
    { key: 'guardians', label: 'أولياء أمور مسجلون', value: f.guardians },
    { key: 'with_child', label: 'أضافوا ملف طفل', value: f.with_child },
    { key: 'intro', label: 'طلبوا جلسة تعريفية', value: f.intro },
    { key: 'enrolled', label: 'أنشأوا اشتراكًا', value: f.enrolled },
    { key: 'paid', label: 'دفعوا واعتُمد الدفع', value: f.paid },
  ];
  return raw.map((s, i) => ({
    ...s,
    fromPrevious: i === 0 ? null : percent(s.value, raw[i - 1]?.value ?? 0),
  }));
}

/** حضور الجلسات خلال 30 يومًا: المكتملة ÷ (المكتملة + غياب الطالب + غياب المدرب). */
export function attendanceRate(k: Kpis): number | null {
  const s = k.sessions;
  return percent(s.completed_30d, s.completed_30d + s.missed_student_30d + s.missed_instructor_30d);
}

/** نسبة الأطفال الفعّالين الذين أجابوا تحديًا خلال 7 أيام. */
export function challengeEngagement(k: Kpis): number | null {
  return percent(k.engagement.answering_7d, k.engagement.active_children);
}

/** نسبة النقر على الإعلانات خلال 30 يومًا. */
export function adsCtr(k: Kpis): number | null {
  if (k.ads.impressions_30d <= 0) return null;
  return Math.round((k.ads.clicks_30d / k.ads.impressions_30d) * 1000) / 10;
}

/** نسبة من يريدون الاستمرار من بين تقييمات الـ30 يومًا. */
export function wantsContinueRate(k: Kpis): number | null {
  return percent(k.satisfaction.wants_continue, k.satisfaction.feedback_30d);
}
