import { z } from 'zod';

import { containsContactInfo } from '@/lib/messages/schemas';

/** حالات طلب الطالب كما في القاعدة، بعبارات يفهمها الطالب وولي الأمر. */
export const REQUEST_STATUS_LABELS = {
  pending: 'بانتظار ولي الأمر',
  approved: 'وافق ولي الأمر',
  declined: 'لم يوافق ولي الأمر',
  cancelled: 'ملغى',
} as const;

export type RequestStatus = keyof typeof REQUEST_STATUS_LABELS;

export const REQUEST_KIND_LABELS = { plan: 'باقة', workshop: 'ورشة' } as const;
export type RequestKind = keyof typeof REQUEST_KIND_LABELS;

const NOTE_MAX = 300;
const CONTACT_ERROR = 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل';

const noteSchema = z
  .string()
  .trim()
  .max(NOTE_MAX, `الملاحظة طويلة (الحد ${NOTE_MAX} حرف)`)
  .refine((v) => !containsContactInfo(v), CONTACT_ERROR)
  .optional()
  .transform((v) => (v ? v : undefined));

/** طلب باقة (planId) أو موعد ورشة (sessionId): أحدهما بحسب النوع. */
export const sendRequestSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('plan'), planId: z.uuid('اختر الباقة'), note: noteSchema }),
  z.object({ kind: z.literal('workshop'), sessionId: z.uuid('اختر الموعد'), note: noteSchema }),
]);

export const cancelRequestSchema = z.object({ requestId: z.uuid('طلب غير صالح') });

export const decideRequestSchema = z.object({
  requestId: z.uuid('طلب غير صالح'),
  approve: z.enum(['yes', 'no']).transform((v) => v === 'yes'),
  note: noteSchema,
});
