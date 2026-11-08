import { z } from 'zod';

/**
 * مسار الأسبوع (المرحلة 1): أنواع النشاط اليومي وقراءة ناتج دوال القاعدة والتحقق من إعدادات اللوحة.
 * القواعد نفسها (أي يوم يأخذ أي نشاط، والنقاط، والأختام) تعيش في القاعدة؛ هنا العرض والتحقق فقط.
 */

const ACTIVITY_SLOTS = ['challenge', 'review', 'mission', 'preview'] as const;
export function isActivitySlot(v: unknown): v is (typeof ACTIVITY_SLOTS)[number] {
  return typeof v === 'string' && (ACTIVITY_SLOTS as readonly string[]).includes(v);
}

/** بداية الأسبوع (السبت) لتاريخ YYYY-MM-DD؛ يطابق `cairo_week_start` في القاعدة. */
export function cairoWeekStart(date: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, m - 1, d));
  const back = (at.getUTCDay() + 1) % 7;
  at.setUTCDate(at.getUTCDate() - back);
  return at.toISOString().slice(0, 10);
}

/** إزاحة تاريخ YYYY-MM-DD بعدد أيام (موجبة أو سالبة). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, m - 1, d));
  at.setUTCDate(at.getUTCDate() + days);
  return at.toISOString().slice(0, 10);
}

/** خيارات التحدي من jsonb القاعدة: عناصر { id, label } السليمة فقط. */
export function parseChallengeOptions(raw: unknown): Array<{ id: string; label: string }> {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((o: unknown) => {
    if (o && typeof o === 'object' && 'id' in o && 'label' in o) {
      const { id, label } = o as { id: unknown; label: unknown };
      if (typeof id === 'string' && typeof label === 'string') return [{ id, label }];
    }
    return [];
  });
}

export type PhraseRow = { context: string; body: string; ageBand: string | null };

/**
 * عبارات مناسبة لسياق وفئة عمرية: عبارات الفئة نفسها مع العامة (بلا فئة). الطفل بلا فئة معروفة لا يرى إلا العامة،
 * فلا تصله عبارة بنبرة فئة أخرى.
 */
export function phrasesForBand(
  rows: readonly PhraseRow[],
  context: string,
  band: string | null,
): string[] {
  return rows
    .filter((r) => r.context === context && (r.ageBand === null || r.ageBand === band))
    .map((r) => r.body);
}

/** اختيار ثابت (لا عشوائي) لعبارة المرشد: نفس اليوم والطفل يعطيان نفس العبارة. */
export function pickPhrase(phrases: readonly string[], seed: string): string | null {
  if (phrases.length === 0) return null;
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return phrases[h % phrases.length] ?? null;
}

const levelSchema = z.object({
  name: z.string(),
  minPercent: z.number(),
});

const configSchema = z.object({
  weeklyGoal: z.number().int().min(1).max(6),
  windowDays: z.number().int().min(1).max(7),
  guideName: z.string().trim().min(1).max(20).default('بوصلة'),
  levels: z.array(levelSchema).min(2).max(10),
});

export type EngagementConfig = z.infer<typeof configSchema>;

export const DEFAULT_ENGAGEMENT_CONFIG: EngagementConfig = {
  weeklyGoal: 4,
  windowDays: 3,
  guideName: 'بوصلة',
  levels: [
    { name: 'مستكشف', minPercent: 0 },
    { name: 'منطلق', minPercent: 10 },
    { name: 'صاعد', minPercent: 25 },
    { name: 'مبادر', minPercent: 45 },
    { name: 'قائد صغير', minPercent: 70 },
    { name: 'رائد', minPercent: 100 },
  ],
};

/** ناتج `engagement_config()`؛ عند فساده نرجع الافتراضي المعروف لا أرقامًا مشكوكًا فيها. */
export function parseEngagementConfig(raw: unknown): EngagementConfig {
  const parsed = configSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_ENGAGEMENT_CONFIG;
}

const passportSchema = z.object({
  stamps: z.number(),
  plan_sessions: z.number(),
  percent: z.number(),
  by_domain: z.array(z.object({ domain: z.string(), stamps: z.number() })),
  level: z.object({ index: z.number(), of: z.number(), name: z.string() }),
  next_level: z.object({ name: z.string(), min_percent: z.number() }).nullable(),
});

export type Passport = z.infer<typeof passportSchema>;

/** ناتج `child_passport()`؛ null إن لم يطابق الشكل (لا نعرض جوازًا مشكوكًا فيه). */
export function parsePassport(raw: unknown): Passport | null {
  const parsed = passportSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/**
 * مستويات من نص: سطر لكل مستوى بصيغة «الاسم | النسبة». المستوى الأول يبدأ من 0 والنسب تصاعدية.
 * يرجع الأخطاء بالعربية ليعرضها النموذج.
 */
export function parseLevelsText(
  text: string,
):
  { ok: true; levels: Array<{ name: string; minPercent: number }> } | { ok: false; error: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== '');
  if (lines.length < 2 || lines.length > 10) {
    return { ok: false, error: 'المستويات من 2 إلى 10، كل مستوى في سطر.' };
  }
  const levels: Array<{ name: string; minPercent: number }> = [];
  for (const line of lines) {
    const parts = line.split('|').map((p) => p.trim());
    const name = parts[0] ?? '';
    const pct = Number(parts[1]);
    if (parts.length !== 2 || name.length < 1 || name.length > 40) {
      return { ok: false, error: `سطر غير صالح: «${line}». الصيغة: الاسم | النسبة` };
    }
    if (!Number.isInteger(pct) || pct < 0 || pct > 100) {
      return { ok: false, error: `نسبة غير صالحة في «${line}» (عدد صحيح من 0 إلى 100).` };
    }
    levels.push({ name, minPercent: pct });
  }
  if (levels[0]?.minPercent !== 0) {
    return { ok: false, error: 'المستوى الأول يبدأ من 0.' };
  }
  for (let i = 1; i < levels.length; i += 1) {
    if ((levels[i]?.minPercent ?? 0) <= (levels[i - 1]?.minPercent ?? 0)) {
      return { ok: false, error: 'نسب المستويات تصاعدية بلا تكرار.' };
    }
  }
  return { ok: true, levels };
}

export function levelsToText(levels: ReadonlyArray<{ name: string; minPercent: number }>): string {
  return levels.map((l) => `${l.name} | ${l.minPercent}`).join('\n');
}

export const engagementConfigFormSchema = z.object({
  weeklyGoal: z.coerce.number('اكتب رقمًا').int('رقم صحيح').min(1, 'من 1').max(6, 'حتى 6'),
  windowDays: z.coerce.number('اكتب رقمًا').int('رقم صحيح').min(1, 'من 1').max(7, 'حتى 7'),
  guideName: z.string().trim().min(1, 'اكتب اسم المرشد').max(20, 'الاسم طويل (20 حرفًا)'),
  levels: z.string().trim().min(1, 'اكتب المستويات'),
});

export const pointsRuleFormSchema = z.object({
  key: z.string().regex(/^[a-z][a-z0-9_]{1,59}$/, 'قاعدة غير صالحة'),
  points: z.coerce.number('اكتب رقمًا').int('رقم صحيح').min(0, 'من 0').max(500, 'حتى 500'),
  active: z.preprocess((v) => v === 'on' || v === 'true', z.boolean()),
});

export const phraseFormSchema = z.object({
  context: z.enum(['welcome', 'done', 'goal_met', 'session_day', 'rest'], 'اختر المناسبة'),
  ageBand: z
    .enum(['', '6-9', '10-12', '13-15', '16-18'], 'فئة عمرية غير صالحة')
    .transform((v) => (v === '' ? null : v)),
  body: z
    .string()
    .trim()
    .min(3, 'اكتب العبارة (3 أحرف على الأقل)')
    .max(200, 'العبارة طويلة (200 حرف)'),
});

const ITEM_KINDS = ['mission', 'preview'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const ITEM_KIND_LABELS: Record<ItemKind, string> = {
  mission: 'نص المهمة (يوم 3)',
  preview: 'نص التمهيد (يوم 6)',
};

export const engagementItemFormSchema = z.object({
  programSessionId: z.uuid('جلسة غير صالحة'),
  kind: z.enum(ITEM_KINDS, 'اختر النوع'),
  body: z.string().trim().min(3, 'اكتب النص (3 أحرف على الأقل)').max(600, 'النص طويل (600 حرف)'),
  status: z.enum(['draft', 'published'], 'اختر الحالة'),
});

export const engagementItemDeleteSchema = z.object({ id: z.uuid('نص غير صالح') });

/** إيقاف أو تفعيل عنصر بمعرّفه (عبارة مرشد، موسم…). القيمة النصية 'true' وحدها تعني التفعيل. */
export const activeToggleSchema = z.object({
  id: z.uuid('عنصر غير صالح'),
  active: z.preprocess((v) => v === 'true', z.boolean()),
});
