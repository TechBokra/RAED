import { z } from 'zod';

/**
 * الإشراف على المدربين (قرار المالك 7 نوفمبر): مشرف لكل 8 مدربين، ومراجعة جلسة من كل مدرب في أول 4 جلسات،
 * ثم عينة 10%. الأرقام تُضبط من لوحة الجودة؛ التحقق مكرَّر في القاعدة (admin_set_quality_setting).
 */
export const SUPERVISION_KEY = 'quality.supervision';

export const RATIO_RANGE = { min: 2, max: 30 } as const;
export const FIRST_SESSIONS_RANGE = { min: 0, max: 10 } as const;
export const SAMPLE_RANGE = { min: 0, max: 100 } as const;

export type SupervisionConfig = {
  traineesPerSupervisor: number;
  firstSessionsReviewed: number;
  samplePercent: number;
};

export const DEFAULT_SUPERVISION: SupervisionConfig = {
  traineesPerSupervisor: 8,
  firstSessionsReviewed: 4,
  samplePercent: 10,
};

const intIn = (label: string, r: { min: number; max: number }) =>
  z.coerce
    .number(`${label}: اكتب رقمًا`)
    .int(`${label}: رقم صحيح`)
    .min(r.min, `${label}: لا يقل عن ${r.min}`)
    .max(r.max, `${label}: لا يزيد على ${r.max}`);

export const supervisionFormSchema = z.object({
  traineesPerSupervisor: intIn('عدد المدربين لكل مشرف', RATIO_RANGE),
  firstSessionsReviewed: intIn('الجلسات الأولى المراجَعة', FIRST_SESSIONS_RANGE),
  samplePercent: intIn('نسبة العينة', SAMPLE_RANGE),
});

export type SupervisionTrainerRow = {
  id: string;
  name: string;
  completed: number;
  reviewedTotal: number;
  needsFirstReview: boolean;
  sampleOwed: number;
  absencesMonth: number;
  unjustifiedMonth: number;
};

export type SupervisionOverview = {
  config: SupervisionConfig;
  trainers: number;
  supervisors: number;
  supervisorsNeeded: number;
  rows: SupervisionTrainerRow[];
};

const rowSchema = z.object({
  id: z.string(),
  name: z.string(),
  completed: z.number(),
  reviewedTotal: z.number(),
  needsFirstReview: z.boolean(),
  sampleOwed: z.number(),
  absencesMonth: z.number(),
  unjustifiedMonth: z.number(),
});

const overviewSchema = z.object({
  config: z.object({
    traineesPerSupervisor: z.number(),
    firstSessionsReviewed: z.number(),
    samplePercent: z.number(),
  }),
  trainers: z.number(),
  supervisors: z.number(),
  supervisorsNeeded: z.number(),
  rows: z.array(rowSchema),
});

/** ناتج quality_supervision_overview. null إن لم يطابق الشكل (لا نعرض أرقامًا مشوّهة). */
export function parseSupervisionOverview(raw: unknown): SupervisionOverview | null {
  const r = overviewSchema.safeParse(raw);
  return r.success ? r.data : null;
}

/** مدرب يحتاج إجراء من المشرف: جلساته الأولى بلا مراجعة، أو عينة مستحقة، أو غياب غير مبرَّر ≥ 2 هذا الشهر. */
export function trainerNeedsAttention(row: SupervisionTrainerRow): boolean {
  return row.needsFirstReview || row.sampleOwed > 0 || row.unjustifiedMonth >= 2;
}

export const ABSENCE_KIND_LABELS = {
  notice: 'إلغاء بإخطار كافٍ',
  late: 'إلغاء متأخر',
  no_show: 'لم يحضر',
} as const;

export type AbsenceKind = keyof typeof ABSENCE_KIND_LABELS;

/** نموذج إلغاء المدرب لجلسته: سبب فقط. */
export const cancelSessionSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  reason: z.string().trim().min(3, 'اكتب سبب الإلغاء').max(500, 'السبب طويل (500 حرف كحد أقصى)'),
});

export const noShowSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  note: z.string().trim().min(3, 'اكتب ملاحظة قصيرة').max(500, 'الملاحظة طويلة (500 حرف كحد أقصى)'),
});

export const justifySchema = z.object({
  absenceId: z.uuid('سجل غير صالح'),
  justified: z.enum(['true', 'false'], 'قيمة غير صالحة'),
});
