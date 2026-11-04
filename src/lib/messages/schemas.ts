import { z } from 'zod';

/**
 * رسائل المنصة: رسالة المدرب الأسبوعية للطفل، ومراسلة ولي الأمر والمدرب.
 * القاعدة تفرض الشروط نفسها (دالة contains_contact_info وحدود الطول)؛ التحقق هنا لرسالة خطأ أوضح قبل الذهاب للقاعدة.
 */

const COACH_MESSAGE_MAX = 500;
const TRAINER_MESSAGE_MAX = 1000;

const DIGIT = '0-9٠-٩۰-۹';

/** يطابق public.contains_contact_info في القاعدة: بريد، روابط، نطاقات، أرقام طويلة، وقنوات تواصل خارجية. */
export function containsContactInfo(text: string): boolean {
  return (
    /(@|https?:|www\.|\.(com|net|org|info|me|io|app|link|ly)([^a-z]|$))/i.test(text) ||
    new RegExp(`[${DIGIT}]{9,}`).test(text) ||
    new RegExp(`([${DIGIT}][ \\-.()]*){11,}`).test(text) ||
    /(whats\s*app|telegram|snap\s*chat|instagram|facebook|messenger|واتس|وتس|تيليجرام|تليجرام|تلجرام|سناب|انستجرام|انستا|إنستجرام|فيسبوك|فيس بوك)/i.test(
      text,
    )
  );
}

const CONTACT_INFO_ERROR_CHILD = 'لا تضع أرقام هاتف أو روابط أو حسابات تواصل في رسالة الطفل';
const CONTACT_INFO_ERROR_THREAD =
  'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل في الرسالة';

function bodySchema(max: number, contactError: string) {
  return z
    .string()
    .trim()
    .min(1, 'اكتب نص الرسالة')
    .max(max, `الرسالة طويلة (الحد ${max} حرف)`)
    .refine((v) => !containsContactInfo(v), contactError);
}

export const coachMessageSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  body: bodySchema(COACH_MESSAGE_MAX, CONTACT_INFO_ERROR_CHILD),
});

const MESSAGE_KINDS = ['message', 'meeting_request'] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];

export const MESSAGE_KIND_LABELS: Record<MessageKind, string> = {
  message: 'رسالة',
  meeting_request: 'طلب لقاء',
};

export const trainerMessageSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  body: bodySchema(TRAINER_MESSAGE_MAX, CONTACT_INFO_ERROR_THREAD),
  kind: z.enum(MESSAGE_KINDS).catch('message'),
});

export const hideMessageSchema = z.object({
  kind: z.enum(['coach', 'trainer']),
  id: z.uuid('رسالة غير صالحة'),
  hidden: z.boolean(),
});
