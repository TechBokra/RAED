import { z } from 'zod';

/**
 * بروتوكول الإحالة لمتخصص (يحتاج مراجعة متخصص أو محامٍ قبل الإطلاق).
 *
 * ثلاث درجات تُحدَّد من الإدارة على البلاغ. الإعداد (المسؤول، إبلاغ ولي الأمر تلقائيًا في الخطر الوشيك،
 * مهلة المتابعة) يُضبط من لوحة التحكم وغير عام. التحقق مكرَّر في القاعدة (`admin_set_safeguarding_setting`).
 */

export const SAFEGUARDING_KEY = 'safeguarding';
export const ESCALATION_MIN_HOURS = 1;
export const ESCALATION_MAX_HOURS = 72;

export type SafeguardingConfig = {
  officerId: string | null;
  notifyGuardianOnRed: boolean;
  escalationHours: number;
};

/** الافتراضي: بلا مسؤول بعد، ولا إبلاغ تلقائي (القرار للمسؤول)، ومهلة 4 ساعات. */
export const DEFAULT_SAFEGUARDING: SafeguardingConfig = {
  officerId: null,
  notifyGuardianOnRed: false,
  escalationHours: 4,
};

const stored = z.object({
  officerId: z.uuid().nullable(),
  notifyGuardianOnRed: z.boolean(),
  escalationHours: z.number().int().min(ESCALATION_MIN_HOURS).max(ESCALATION_MAX_HOURS),
});

export function parseSafeguardingConfig(raw: unknown): SafeguardingConfig {
  const r = stored.safeParse(raw);
  return r.success ? r.data : DEFAULT_SAFEGUARDING;
}

export const safeguardingFormSchema = z.object({
  officerId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .pipe(z.uuid('مسؤول غير صالح').nullable()),
  notifyGuardianOnRed: z.enum(['true', 'false']).transform((v) => v === 'true'),
  escalationHours: z.coerce
    .number('المهلة: اكتب رقمًا')
    .int('المهلة: رقم صحيح')
    .min(ESCALATION_MIN_HOURS, `المهلة: لا تقل عن ${ESCALATION_MIN_HOURS}`)
    .max(ESCALATION_MAX_HOURS, `المهلة: لا تزيد على ${ESCALATION_MAX_HOURS}`),
});

export const REFERRAL_LEVELS = ['pedagogical', 'psychological', 'imminent'] as const;
export type ReferralLevel = (typeof REFERRAL_LEVELS)[number];

export const REFERRAL_LEVEL_INFO: Record<
  ReferralLevel,
  { label: string; color: string; when: string; action: string; needsNote: boolean }
> = {
  pedagogical: {
    label: 'تربوية',
    color: 'green',
    when: 'صعوبة تعلّم أو انتباه أو التزام، بلا قلق على السلامة.',
    action: 'تُعالج داخل البرنامج: توجيه المدرب والمشرف وتوصيات لولي الأمر في التقرير.',
    needsNote: false,
  },
  psychological: {
    label: 'نفسية أو سلوكية',
    color: 'yellow',
    when: 'حزن أو قلق مستمر أو تنمّر أو سلوك مقلق، دون خطر وشيك.',
    action: 'إحالة لمتخصص مناسب، وإبلاغ ولي الأمر بالتوجيه عبر المنصة، ومتابعة من المسؤول.',
    needsNote: true,
  },
  imminent: {
    label: 'خطر وشيك',
    color: 'red',
    when: 'إيذاء للنفس أو من الغير، استغلال، أو أي خطر على سلامة الطفل الآن.',
    action:
      'تصرّف فوري من المسؤول مع الجهة المختصة (خط نجدة الطفل). قرار إبلاغ ولي الأمر للمسؤول إلا إذا فعّلت الإدارة الإبلاغ التلقائي.',
    needsNote: true,
  },
};

/** أرقام الطوارئ (مراجَعة من مصادر منشورة في 2026-11). تُراجَع قبل الإطلاق. */
export const HOTLINES = [
  { name: 'خط نجدة الطفل', number: '16000', note: 'على مدار الساعة' },
  { name: 'الخط الساخن للصحة النفسية', number: '08008880700', note: 'أو 16328' },
] as const;

/** يتجاوز البلاغ العاجل غير المحلول مهلة المتابعة؟ (عرض فقط، بلا إشعار تلقائي.) */
export function isOverdue(
  i: { severity: string; status: string; createdAt: string },
  hours: number,
  now: number = Date.now(),
): boolean {
  return (
    i.severity === 'urgent' &&
    i.status === 'open' &&
    now - new Date(i.createdAt).getTime() > hours * 60 * 60 * 1000
  );
}

export const triageFormSchema = z
  .object({
    incidentId: z.uuid('بلاغ غير صالح'),
    level: z.enum(REFERRAL_LEVELS, 'اختر درجة الإحالة'),
    note: z.string().trim().max(2000, 'الملاحظة طويلة جدًا (2000 حرف كحد أقصى)').default(''),
    informGuardian: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),
  })
  .refine((v) => !REFERRAL_LEVEL_INFO[v.level].needsNote || v.note.length >= 10, {
    path: ['note'],
    message: 'اكتب ماذا فعلت ولمن أحلت الحالة (10 أحرف على الأقل).',
  });
