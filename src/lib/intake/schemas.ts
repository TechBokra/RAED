import { z } from 'zod';

import { COACH_ITEM_IDS, INTAKE_DOMAINS, PARENT_ITEM_IDS } from './questionnaire';

const rating = z.number().int().min(1).max(4);

/** يبني كائن التقديرات من حقول النموذج (`r_<id>`) ويشترط اكتمال البنود كلها. */
function ratingsSchema(ids: readonly string[], missing: string) {
  return z.record(z.string(), rating).superRefine((val, ctx) => {
    for (const id of ids) {
      if (val[id] === undefined) {
        ctx.addIssue({ code: 'custom', message: missing });
        return;
      }
    }
  });
}

export const intakeSchema = z.object({
  childId: z.uuid('اختر الابن'),
  ratings: ratingsSchema(PARENT_ITEM_IDS, 'أجب عن كل البنود'),
  goals: z.string().trim().max(1500, 'النص طويل (الحد 1500 حرف)').optional(),
  concerns: z.string().trim().max(1500, 'النص طويل (الحد 1500 حرف)').optional(),
  strengths: z.string().trim().max(1500, 'النص طويل (الحد 1500 حرف)').optional(),
});

export const requestIntroSchema = z.object({
  childId: z.uuid('اختر الابن'),
  note: z.string().trim().max(500, 'الملاحظة طويلة (الحد 500 حرف)').optional(),
});

export const scheduleIntroSchema = z.object({
  requestId: z.uuid('طلب غير صالح'),
  instructorId: z.uuid('اختر المدرب'),
  scheduledAt: z.iso.datetime({ offset: true, error: 'موعد غير صالح' }),
  meetingUrl: z
    .string()
    .trim()
    .max(500, 'الرابط طويل')
    .refine((v) => v === '' || v.startsWith('https://'), 'الرابط يجب أن يبدأ بـ https://')
    .optional(),
});

export const cancelIntroSchema = z.object({ requestId: z.uuid('طلب غير صالح') });

export const coachObservationSchema = z.object({
  introId: z.uuid('جلسة غير صالحة'),
  ratings: ratingsSchema(COACH_ITEM_IDS, 'قيّم كل البنود'),
  summary: z.string().trim().min(1, 'اكتب ملخص الملاحظات').max(3000, 'الملخص طويل (الحد 3000 حرف)'),
  domain: z.enum(INTAKE_DOMAINS, 'محور غير صالح').optional(),
});

/** يجمع حقول `r_<id>` من FormData إلى كائن أرقام (ما لم يُجب عنه لا يُضاف). */
export function collectRatings(formData: FormData, ids: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of ids) {
    const raw = formData.get(`r_${id}`);
    if (typeof raw === 'string' && raw !== '') {
      const n = Number(raw);
      if (Number.isInteger(n)) out[id] = n;
    }
  }
  return out;
}

export const INTRO_STATUS_LABELS = {
  new: 'بانتظار الجدولة',
  scheduled: 'مجدولة',
  completed: 'مكتملة',
  cancelled: 'ملغاة',
} as const;

export type IntroStatus = keyof typeof INTRO_STATUS_LABELS;
