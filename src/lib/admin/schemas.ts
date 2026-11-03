import { z } from 'zod';

export const sessionStatusSchema = z.object({
  sessionId: z.uuid('معرّف الجلسة غير صالح'),
  status: z.enum(['approved', 'draft'], 'حالة غير صالحة'),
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
