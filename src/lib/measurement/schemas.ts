import { z } from 'zod';

/**
 * القياس بثلاث نقاط (قبلي/منتصف/بعدي) وثلاثة مستويات لكل محور (قرار المالك 7 نوفمبر).
 * مبني مغلقًا: لا يعمل حتى يفتحه المالك، ولا مستوى بلا عتبات يضبطها المدير العلمي من اللوحة.
 * الحساب والتوقيت والخصوصية في القاعدة (supabase/migrations/20261107280000_measurement.sql)؛ هنا التحقق والتسميات فقط.
 * ليس تشخيصًا ولا تصنيفًا للطفل: مؤشرات تقدّم يراجعها مشرف الجودة قبل أن تصل لولي الأمر.
 */
export const MEASUREMENT_POINTS = ['baseline', 'mid', 'end'] as const;
export type MeasurementPoint = (typeof MEASUREMENT_POINTS)[number];

export const POINT_LABELS: Record<MeasurementPoint, string> = {
  baseline: 'القياس القبلي',
  mid: 'منتصف البرنامج',
  end: 'القياس البعدي',
};

export const SOURCES = ['child', 'trainer', 'guardian'] as const;
export type MeasurementSource = (typeof SOURCES)[number];

export const SOURCE_LABELS: Record<MeasurementSource, string> = {
  child: 'الطفل',
  trainer: 'المدرب',
  guardian: 'ولي الأمر',
};

export const FORMS = ['A', 'B'] as const;
export type MeasurementForm = (typeof FORMS)[number];

/** القبلي والبعدي بالنسخة A، والمنتصف بالنسخة B (يقلّل أثر التذكّر). نفس قاعدة القاعدة. */
export const FORM_LABELS: Record<MeasurementForm, string> = {
  A: 'النسخة A (القبلي والبعدي)',
  B: 'النسخة B (المنتصف)',
};

export const MEASUREMENT_DOMAINS = [
  'psychological',
  'social',
  'religious',
  'health',
  'personal',
] as const;
export type MeasurementDomain = (typeof MEASUREMENT_DOMAINS)[number];

export const MEASUREMENT_BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
export type MeasurementBand = (typeof MEASUREMENT_BANDS)[number];

export const LEVEL_LABELS = {
  starting: 'في البداية',
  progressing: 'في تقدّم',
  mastered: 'متمكّن',
} as const;
export type MeasurementLevel = keyof typeof LEVEL_LABELS;

/** مقياس الإجابة 1–4 (لا خيار محايد ليتحدد الميل). */
export const ANSWER_CHOICES = [
  { value: 1, label: 'نادرًا' },
  { value: 2, label: 'أحيانًا' },
  { value: 3, label: 'غالبًا' },
  { value: 4, label: 'دائمًا' },
] as const;

export const MAX_ITEMS_PER_GROUP = 30;
export const MIN_ITEMS_TO_APPROVE = 3;

/** هل يجيب الطفل نفسه في هذه الفئة؟ (من 10 سنوات). */
export function childAnswersIn(band: MeasurementBand): boolean {
  return band !== '6-9';
}

/** علامة البند العكسي في سطر الإدخال الجماعي: يبدأ السطر بـ «(ع)». */
const REVERSE_MARK = '(ع)';

/** يحوّل نصًا (بند في كل سطر) إلى بنود. السطر الذي يبدأ بـ «(ع)» بند عكسي (الدرجة العالية تعني الأقل تمكنًا). */
export function parseBulkItems(text: string): { body: string; reverse: boolean }[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) =>
      line.startsWith(REVERSE_MARK)
        ? { body: line.slice(REVERSE_MARK.length).trim(), reverse: true }
        : { body: line, reverse: false },
    );
}

export const setEnabledSchema = z.object({
  enabled: z.enum(['true', 'false'], 'اختر الحالة').transform((v) => v === 'true'),
});

const groupShape = {
  domain: z.enum(MEASUREMENT_DOMAINS, 'اختر المحور'),
  ageBand: z.enum(MEASUREMENT_BANDS, 'اختر الفئة العمرية'),
  source: z.enum(SOURCES, 'اختر المصدر'),
  form: z.enum(FORMS, 'اختر النسخة'),
};

const noChildIn6to9 = (v: { ageBand: MeasurementBand; source: MeasurementSource }) =>
  v.source !== 'child' || childAnswersIn(v.ageBand);
const CHILD_6_9_MESSAGE = 'لا بنود للطفل في فئة ٦–٩ (يجيب من 10 سنوات)';

export const approveGroupSchema = z
  .object(groupShape)
  .refine(noChildIn6to9, { path: ['source'], message: CHILD_6_9_MESSAGE });

export const addItemsSchema = z
  .object({ ...groupShape, text: z.string().trim().min(1, 'اكتب بندًا واحدًا على الأقل') })
  .refine(noChildIn6to9, { path: ['source'], message: CHILD_6_9_MESSAGE })
  .transform((v, ctx) => {
    const items = parseBulkItems(v.text);
    if (items.length === 0 || items.length > MAX_ITEMS_PER_GROUP) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: `أضف من بند إلى ${MAX_ITEMS_PER_GROUP} بندًا (بند في كل سطر)`,
      });
      return z.NEVER;
    }
    const bad = items.find((i) => i.body.length < 3 || i.body.length > 300);
    if (bad) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'نص كل بند من 3 إلى 300 حرف',
      });
      return z.NEVER;
    }
    return { domain: v.domain, ageBand: v.ageBand, source: v.source, form: v.form, items };
  });

export const updateItemSchema = z.object({
  itemId: z.uuid('بند غير صالح'),
  body: z.string().trim().min(3, 'نص البند من 3 إلى 300 حرف').max(300, 'نص البند من 3 إلى 300 حرف'),
  reverse: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const deleteItemSchema = z.object({ itemId: z.uuid('بند غير صالح') });

export const thresholdSchema = z
  .object({
    domain: z.enum(MEASUREMENT_DOMAINS, 'اختر المحور'),
    ageBand: z.enum(MEASUREMENT_BANDS, 'اختر الفئة العمرية'),
    low: z.coerce.number('العتبة الأولى: اكتب رقمًا').gt(0, 'العتبة الأولى أكبر من 0'),
    high: z.coerce.number('العتبة الثانية: اكتب رقمًا').max(100, 'العتبة الثانية لا تزيد على 100'),
  })
  .refine((v) => v.low < v.high, { path: ['high'], message: 'العتبة الثانية أكبر من الأولى' });

export const reviewSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  point: z.enum(MEASUREMENT_POINTS, 'نقطة غير صالحة'),
});

export const submitSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  point: z.enum(MEASUREMENT_POINTS, 'نقطة غير صالحة'),
  source: z.enum(SOURCES, 'مصدر غير صالح'),
  answers: z
    .array(
      z.object({
        item: z.uuid('بند غير صالح'),
        value: z.number().int().min(1, 'الإجابة من 1 إلى 4').max(4, 'الإجابة من 1 إلى 4'),
      }),
    )
    .min(1, 'أجب عن بند واحد على الأقل')
    .max(300),
});

/** يستخرج إجابات النموذج: الحقول باسم `a:<itemId>` وقيمتها 1–4. */
export function collectAnswers(
  entries: Iterable<[string, unknown]>,
): { item: string; value: number }[] {
  const out: { item: string; value: number }[] = [];
  for (const [key, raw] of entries) {
    if (!key.startsWith('a:') || typeof raw !== 'string' || raw === '') continue;
    out.push({ item: key.slice(2), value: Number(raw) });
  }
  return out;
}
