import { z } from 'zod';

import { ADMIN_PERMISSIONS } from '@/lib/auth/roles';
import { normalizePhone, PHONE_ERROR } from '@/lib/phone';

const CREATABLE_ROLES = ['guardian', 'instructor', 'general_supervisor', 'super_admin'] as const;
/** أدوار إدارية: لا يمنحها إلا المدير العام (تفرضه القاعدة للمتصفح، ونفرضه هنا للخادم لأنه يتجاوز القاعدة). */
export const PRIVILEGED_ROLES = ['general_supervisor', 'super_admin'] as const;

export const createUserSchema = z
  .object({
    fullName: z.string().trim().min(2, 'اكتب الاسم الكامل').max(120, 'الاسم طويل جدًا'),
    email: z.string().trim().toLowerCase().max(254).pipe(z.email('اكتب بريدًا إلكترونيًا صحيحًا')),
    /** واتساب/هاتف صاحب الحساب (اختياري): يُحفظ في ملفه ويُستعمل لإرسال بيانات الدخول. */
    phone: z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (v === '') return undefined;
        const n = normalizePhone(v);
        if (!n) ctx.addIssue({ code: 'custom', message: PHONE_ERROR });
        return n ?? undefined;
      })
      .optional(),
    role: z.enum(CREATABLE_ROLES, 'اختر الدور'),
    adminRoleId: z.uuid().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role === 'general_supervisor' && !v.adminRoleId) {
      ctx.addIssue({
        code: 'custom',
        path: ['adminRoleId'],
        message: 'اختر الدور الإداري (الصلاحيات) للمشرف',
      });
    }
  });

export const createChildSchema = z.object({
  guardianId: z.uuid('اختر ولي الأمر'),
  fullName: z.string().trim().min(2, 'اكتب اسم الطفل').max(120, 'الاسم طويل جدًا'),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'اختر تاريخ الميلاد'),
  gender: z.enum(['male', 'female', '']).optional(),
});

export const suspendSchema = z.object({
  userId: z.uuid('مستخدم غير صالح'),
  suspend: z.enum(['true', 'false']).transform((v) => v === 'true'),
});

export const userIdSchema = z.object({ userId: z.uuid('مستخدم غير صالح') });
export const childIdSchema = z.object({ childId: z.uuid('ملف الطفل غير صالح') });

export const adminRoleSchema = z.object({
  roleId: z.uuid().optional(),
  name: z.string().trim().min(2, 'اكتب اسم الدور').max(40, 'الاسم طويل جدًا'),
  permissions: z.array(z.enum(ADMIN_PERMISSIONS)).min(1, 'اختر صلاحية واحدة على الأقل'),
});

export const PERMISSION_LABELS: Record<(typeof ADMIN_PERMISSIONS)[number], string> = {
  canManageUsers: 'إدارة المستخدمين',
  canManageInstructors: 'إدارة المدربين واعتماداتهم',
  canManageEnrollments: 'إدارة الاشتراكات والجلسات',
  canConfirmPayments: 'تأكيد الدفع',
  canManageContent: 'إدارة المحتوى (المنهج، الخطط، التحديات)',
  canReviewQuality: 'مراجعة الجودة',
  canManageSettings: 'إدارة الإعدادات',
  canViewReports: 'عرض التقارير وسجل القرارات',
  canManageIncidents: 'إدارة البلاغات',
};
