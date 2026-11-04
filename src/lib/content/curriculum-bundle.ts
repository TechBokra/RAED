import { z } from 'zod';

import raw from '@/content/curriculum.json';

/**
 * حزمة المنهج المرفقة بالتطبيق (مصدرها ملفات المشروع عبر supabase/seed/build_content.py).
 * تُستعمل لزر «استيراد المنهج» في لوحة الإدارة: يحمّل الناقص فقط كمسودات ولا يعتمد شيئًا ولا يفعّل خطة.
 * ليست بيانات تجريبية: كل جلسة منقولة من وثيقة البرنامج التدريبي للفئة العمرية.
 */

const DOMAINS = ['psychological', 'social', 'religious', 'personal', 'health'] as const;
const BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;

const sessionSchema = z.object({
  position: z.number().int().min(1).max(200),
  domain: z.enum(DOMAINS),
  title: z.string().trim().min(1),
  mainGoal: z.string().trim().min(1),
  subGoals: z.array(z.string().trim().min(1)).min(1),
  coreActivity: z.string().trim().min(1),
  appliedChallenge: z.string().trim().min(1),
});

const planSchema = z.object({
  name: z.string().trim().min(1),
  sessionsCount: z.number().int().min(1).max(200),
  durationMonths: z.number().int().min(1).max(36),
  pricePerSession: z.number().positive(),
});

const programSchema = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/),
  name: z.string().trim().min(1),
  ageBand: z.enum(BANDS),
  domains: z.array(z.enum(DOMAINS)).min(1),
  description: z.string().trim().min(1),
  sessions: z.array(sessionSchema).min(1),
  plans: z.array(planSchema).min(1),
});

const bundleSchema = z.array(programSchema).min(1);

export type BundleSession = z.infer<typeof sessionSchema>;
export type BundlePlan = z.infer<typeof planSchema>;
export type BundleProgram = z.infer<typeof programSchema>;

/** يتحقق من شكل الحزمة (يرمي عند التلف: الحزمة جزء من الكود ويُختبر في CI). */
export function parseCurriculumBundle(input: unknown): BundleProgram[] {
  return bundleSchema.parse(input);
}

let cached: BundleProgram[] | null = null;

export function getCurriculumBundle(): BundleProgram[] {
  cached ??= parseCurriculumBundle(raw);
  return cached;
}

export function findBundleProgram(slug: string): BundleProgram | undefined {
  return getCurriculumBundle().find((p) => p.slug === slug);
}

export type ExistingProgramState = {
  /** مواضع الجلسات الموجودة في القاعدة لهذا البرنامج. */
  positions: ReadonlySet<number>;
  /** أعداد جلسات الخطط الموجودة. */
  planSessionCounts: ReadonlySet<number>;
};

export type ImportPlan = {
  sessions: BundleSession[];
  plans: (BundlePlan & { priceTotal: number })[];
};

/** ما ينقص القاعدة من الحزمة (بلا لمس الموجود: لا استبدال ولا تعديل لمحتوى اعتُمد). */
export function planProgramImport(
  program: BundleProgram,
  existing: ExistingProgramState,
): ImportPlan {
  return {
    sessions: program.sessions.filter((s) => !existing.positions.has(s.position)),
    plans: program.plans
      .filter((p) => !existing.planSessionCounts.has(p.sessionsCount))
      .map((p) => ({
        ...p,
        priceTotal: Math.round(p.sessionsCount * p.pricePerSession * 100) / 100,
      })),
  };
}
