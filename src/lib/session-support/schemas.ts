import { z } from 'zod';

/** بلاغات وتأجيل وتقييم الجلسات. القاعدة تعيد التحقق من كل شيء؛ هذه طبقة رسائل واضحة بالعربية. */

export const INCIDENT_CATEGORIES = [
  'child_safety',
  'wellbeing_concern',
  'conduct',
  'session_control',
  'technical',
  'other',
] as const;

export const INCIDENT_CATEGORY_LABELS: Record<(typeof INCIDENT_CATEGORIES)[number], string> = {
  child_safety: 'سلامة الطفل',
  wellbeing_concern: 'قلق على الطفل نفسيًا',
  conduct: 'سلوك غير لائق',
  session_control: 'الجلسة خرجت عن السيطرة',
  technical: 'مشكلة تقنية',
  other: 'أخرى',
};

/** الفئات التي تُعامل عاجلة دائمًا في القاعدة (لا يقررها المُبلّغ). */
export const ALWAYS_URGENT: ReadonlySet<string> = new Set(['child_safety', 'wellbeing_concern']);

export const INCIDENT_STATUS_LABELS = {
  open: 'مفتوح',
  in_progress: 'قيد المتابعة',
  resolved: 'تم الحل',
} as const;

export const CHANGE_STATUS_LABELS = {
  pending: 'بانتظار القرار',
  approved: 'تمت الموافقة',
  rejected: 'مرفوض',
  cancelled: 'ملغى',
} as const;

export const incidentSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  category: z.enum(INCIDENT_CATEGORIES, 'اختر نوع البلاغ'),
  severity: z.enum(['normal', 'urgent']).default('normal'),
  description: z
    .string()
    .trim()
    .min(10, 'اكتب ما حدث في سطر أو اثنين على الأقل')
    .max(4000, 'الوصف طويل جدًا (4000 حرف كحد أقصى)'),
});

export const changeRequestSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  proposedLocal: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'اختر الموعد المقترح (تاريخ ووقت)'),
  reason: z
    .string()
    .trim()
    .min(3, 'اكتب سبب التأجيل')
    .max(1000, 'السبب طويل جدًا (1000 حرف كحد أقصى)'),
});

const rating = (message: string) =>
  z.coerce.number(message).int(message).min(1, message).max(5, message);

export const feedbackSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  understanding: rating('قيّم مدى فهم طفلك للجلسة (1–5)'),
  comfort: rating('قيّم راحة طفلك أثناء الجلسة (1–5)'),
  wantsToContinue: z.enum(['yes', 'no'], 'هل يرغب طفلك في المتابعة؟'),
  comment: z.string().trim().max(1000, 'الملاحظة طويلة جدًا (1000 حرف كحد أقصى)').optional(),
});

export const changeDecisionSchema = z.object({
  requestId: z.uuid('طلب غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(1000, 'الملاحظة طويلة جدًا').optional(),
});

export const incidentUpdateSchema = z.object({
  incidentId: z.uuid('بلاغ غير صالح'),
  status: z.enum(['open', 'in_progress', 'resolved'], 'حالة غير صالحة'),
  note: z.string().trim().max(2000, 'الملاحظة طويلة جدًا (2000 حرف كحد أقصى)').optional(),
});

export const qaReviewSchema = z.object({
  sessionId: z.uuid('جلسة غير صالحة'),
  score: z.coerce
    .number('اختر تقييم الجودة')
    .int('اختر تقييم الجودة')
    .min(1, 'اختر تقييم الجودة')
    .max(5, 'اختر تقييم الجودة'),
  notes: z.string().trim().max(4000, 'الملاحظات طويلة جدًا (4000 حرف كحد أقصى)').optional(),
});
