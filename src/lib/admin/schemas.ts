import { z } from 'zod';

export const sessionStatusSchema = z.object({
  sessionId: z.uuid('معرّف الجلسة غير صالح'),
  status: z.enum(['approved', 'draft'], 'حالة غير صالحة'),
});

export const importProgramSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{1,60}$/, 'برنامج غير صالح'),
});

export const planActiveSchema = z.object({
  planId: z.uuid('معرّف الخطة غير صالح'),
  active: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const planPriceSchema = z.object({
  planId: z.uuid('معرّف الخطة غير صالح'),
  price: z
    .string()
    .trim()
    .regex(/^\d{1,7}(\.\d{1,2})?$/, 'اكتب سعرًا صحيحًا بالأرقام')
    .transform(Number)
    .refine((n) => n > 0 && n <= 1_000_000, 'السعر خارج الحدود المعقولة'),
});

export const challengeStatusSchema = z
  .object({
    itemId: z.uuid('معرّف التحدي غير صالح').optional(),
    sessionId: z.uuid('معرّف الجلسة غير صالح').optional(),
    status: z.enum(['published', 'draft'], 'حالة غير صالحة'),
  })
  .refine((v) => Boolean(v.itemId) !== Boolean(v.sessionId), 'حدّد تحديًا واحدًا أو جلسة كاملة');

export const challengeScopeStatusSchema = z
  .object({
    band: z.enum(['6-9', '10-12', '13-15', '16-18'], 'فئة غير صالحة').optional(),
    domain: z
      .enum(['psychological', 'social', 'religious', 'health', 'personal'], 'محور غير صالح')
      .optional(),
    all: z.literal('1').optional(),
    status: z.enum(['published', 'draft'], 'حالة غير صالحة'),
  })
  .refine((v) => Boolean(v.band ?? v.domain ?? v.all), 'حدّد الفئة أو المحور أو «كل المنصة»');

export const challengeEditSchema = z.object({
  itemId: z.uuid('معرّف التحدي غير صالح'),
  prompt: z.string().trim().min(3, 'اكتب نص التحدي').max(1000, 'النص طويل (1000 حرف)'),
  explanation: z
    .string()
    .trim()
    .max(1000, 'الشرح طويل (1000 حرف)')
    .transform((v) => (v === '' ? null : v)),
  difficulty: z.coerce
    .number('اختر الصعوبة')
    .int()
    .min(1, 'الصعوبة 1 إلى 3')
    .max(3, 'الصعوبة 1 إلى 3'),
  correct: z.string().trim().max(60).optional(),
});

export const promoteInstructorSchema = z.object({
  userId: z.uuid('اختر المستخدم'),
  displayName: z.string().trim().min(2, 'اكتب اسم المدرب').max(120, 'الاسم طويل جدًا'),
});

export const instructorStatusSchema = z.object({
  instructorId: z.uuid('مدرب غير صالح'),
  status: z.enum(['active', 'suspended', 'pending_training', 'pending_approval'], 'حالة غير صالحة'),
});

export const accreditationSchema = z.object({
  instructorId: z.uuid('مدرب غير صالح'),
  domain: z.enum(['psychological', 'social', 'religious', 'health', 'personal'], 'مجال غير صالح'),
  ageBand: z.enum(['6-9', '10-12', '13-15', '16-18'], 'فئة عمرية غير صالحة'),
  approve: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const assignInstructorSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  instructorId: z.uuid('اختر المدرب'),
});

export const reviewProfileRequestSchema = z.object({
  requestId: z.uuid('طلب غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(1000, 'الملاحظة طويلة جدًا').optional(),
});
