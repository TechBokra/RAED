import { z } from 'zod';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { loginIdentifierToEmail } from '@/lib/children/credentials';

/** مخططات التحقق لنماذج الدخول والتسجيل (docs/engineering-standards.md §5). رسائلها عربية للمستخدم. */

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, 'اكتب بريدك الإلكتروني')
  .max(254, 'البريد الإلكتروني طويل جدًا')
  .pipe(z.email('اكتب بريدًا إلكترونيًا صحيحًا'));

// 72 بايت حدّ bcrypt لدى Supabase؛ ما فوقه يُقتطع بصمت فنرفضه صراحة.
const password = z
  .string()
  .min(8, 'كلمة المرور 8 أحرف على الأقل')
  .max(72, 'كلمة المرور طويلة جدًا (72 حرفًا كحد أقصى)');

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'اكتب اسمك الكامل').max(120, 'الاسم طويل جدًا'),
  email,
  password,
});

/** تسجيل «مستخدم»: من 13 إلى 18 سنة (مطابق لقيد القاعدة)، بتاريخ ميلاد صحيح. */
export const memberSignUpSchema = signUpSchema
  .extend({ birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'اختر تاريخ ميلادك') })
  .superRefine((v, ctx) => {
    const age = ageInYears(v.birthDate, cairoToday());
    if (age === null) {
      ctx.addIssue({ code: 'custom', path: ['birthDate'], message: 'تاريخ الميلاد غير صحيح' });
    } else if (age < 13) {
      ctx.addIssue({
        code: 'custom',
        path: ['birthDate'],
        message: 'حساب «مستخدم» لمن عمره 13 سنة فأكثر. يسجّل ولي أمرك ويضيفك من حسابه.',
      });
    } else if (age > 18) {
      ctx.addIssue({
        code: 'custom',
        path: ['birthDate'],
        message: 'البرامج الحالية لأعمار من 13 إلى 18 سنة.',
      });
    }
  });

/** الدخول بالبريد (ولي الأمر/المدرب/الإدارة) أو باسم دخول (حساب طفل). */
const loginIdentifier = z
  .string()
  .trim()
  .min(1, 'اكتب بريدك الإلكتروني أو اسم الدخول')
  .max(254, 'القيمة طويلة جدًا')
  .transform(loginIdentifierToEmail)
  .pipe(z.email('اكتب بريدًا إلكترونيًا أو اسم دخول صحيحًا'));

export const signInSchema = z.object({
  email: loginIdentifier,
  password: z.string().min(1, 'اكتب كلمة المرور').max(72),
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'كلمتا المرور غير متطابقتين',
  });

export type SignUpInput = z.infer<typeof signUpSchema>;
export type MemberSignUpInput = z.infer<typeof memberSignUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;

/** يحوّل أول خطأ Zod إلى (رسالة، حقل) ليعرضه النموذج عند الخانة المعنية. */
export function firstIssue(error: z.ZodError): { message: string; field: string } {
  const issue = error.issues[0];
  return { message: issue?.message ?? 'بيانات غير صحيحة', field: String(issue?.path[0] ?? '') };
}
