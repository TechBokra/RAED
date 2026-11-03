import { z } from 'zod';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { normalizePhone, PHONE_ERROR } from '@/lib/phone';

/** نموذج التقديم الإلكتروني للمدربين (وثيقة «نموذج بيانات التقديم الإلكتروني») وقواعده. */

const MIN_APPLICANT_AGE = 21;
export const AGE_BANDS = ['6-9', '10-12', '13-15', '16-18'] as const;
export const DOMAINS = ['psychological', 'social', 'religious', 'health', 'personal'] as const;
export const DEGREES = ['bachelor', 'master', 'doctorate'] as const;
export const TECH_SKILLS = ['video_calls', 'interactive_tools', 'equipment'] as const;
export type RequestStatus = 'new' | 'reviewing' | 'accepted' | 'rejected';

export const DEGREE_LABELS: Record<string, string> = {
  bachelor: 'بكالوريوس / ليسانس',
  master: 'ماجستير',
  doctorate: 'دكتوراه',
};

export const TECH_SKILL_LABELS: Record<string, string> = {
  video_calls: 'أجيد الجلسات عبر مكالمات الفيديو',
  interactive_tools: 'أستعمل أدوات تفاعلية (لوحات، ألعاب، عروض)',
  equipment: 'لدي جهاز وإنترنت مستقر وبيئة هادئة',
};

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'جديد',
  reviewing: 'قيد المراجعة',
  accepted: 'مقبول',
  rejected: 'مرفوض',
};

const text = (label: string, min: number, max: number) =>
  z
    .string()
    .trim()
    .min(min, `${label}: اكتب ${min} أحرف على الأقل`)
    .max(max, `${label}: طويل جدًا (${max} حرفًا كحد أقصى)`);

const subset = <T extends readonly [string, ...string[]]>(values: T, empty: string) =>
  z.array(z.enum(values)).min(1, empty);

export const joinRequestSchema = z
  .object({
    fullName: text('الاسم الكامل', 2, 120),
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const n = normalizePhone(v);
        if (!n) ctx.addIssue({ code: 'custom', message: PHONE_ERROR });
        return n ?? '';
      }),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('اكتب بريدًا إلكترونيًا صحيحًا')),
    city: text('المدينة', 2, 80),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'اختر تاريخ الميلاد')
      .refine((v) => {
        const age = ageInYears(v, cairoToday());
        return age !== null && age >= MIN_APPLICANT_AGE;
      }, `يشترط ألا يقل عمر المتقدم عن ${MIN_APPLICANT_AGE} سنة`),
    gender: z.enum(['male', 'female', '']).optional(),
    degree: z.enum(DEGREES, 'اختر المؤهل'),
    major: text('التخصص', 2, 120),
    university: text('الجامعة', 2, 120),
    graduationYear: z.coerce
      .number('اكتب سنة التخرج')
      .int('سنة التخرج غير صحيحة')
      .min(1960, 'سنة التخرج غير صحيحة')
      .max(new Date().getFullYear(), 'سنة التخرج غير صحيحة'),
    hasExperience: z
      .enum(['yes', 'no'], 'اختر: هل لديك خبرة مع الأطفال؟')
      .transform((v) => v === 'yes'),
    experienceYears: z.string().trim().optional(),
    experienceDescription: z.string().trim().max(1500, 'الوصف طويل جدًا').optional(),
    experienceAgeBands: z.array(z.enum(AGE_BANDS)).default([]),
    domains: subset(DOMAINS, 'اختر مجالًا واحدًا على الأقل'),
    preferredAgeBands: subset(AGE_BANDS, 'اختر فئة عمرية واحدة على الأقل'),
    techSkills: z.array(z.enum(TECH_SKILLS)).default([]),
    signatureName: text('التوقيع', 2, 120),
    confirmed: z.literal('on', 'يلزم الإقرار بصحة البيانات'),
  })
  .superRefine((v, ctx) => {
    if (v.hasExperience) {
      const years = Number(v.experienceYears);
      if (!v.experienceYears || !Number.isInteger(years) || years < 0 || years > 60) {
        ctx.addIssue({
          code: 'custom',
          path: ['experienceYears'],
          message: 'اكتب سنوات الخبرة (من 0 إلى 60)',
        });
      }
    }
  });

export type JoinRequestInput = z.output<typeof joinRequestSchema>;

/** الرد على الطلب: رفض يلزمه سبب. */
export const reviewJoinRequestSchema = z
  .object({
    requestId: z.uuid('طلب غير صالح'),
    status: z.enum(['reviewing', 'rejected'], 'قرار غير صالح'),
    note: z.string().trim().max(500, 'الملاحظة طويلة جدًا').optional(),
  })
  .superRefine((v, ctx) => {
    if (v.status === 'rejected' && !v.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'اكتب سبب الرفض' });
    }
  });

export const acceptJoinRequestSchema = z.object({ requestId: z.uuid('طلب غير صالح') });
