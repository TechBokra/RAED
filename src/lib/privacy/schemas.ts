import { z } from 'zod';

export const DATA_REQUEST_KINDS = ['delete_account', 'delete_child', 'export_data'] as const;
export type DataRequestKind = (typeof DATA_REQUEST_KINDS)[number];

export type DataRequestStatus = 'open' | 'in_review' | 'completed' | 'rejected';

export const DATA_REQUEST_KIND_LABELS: Record<DataRequestKind, string> = {
  delete_account: 'حذف حسابي وكل بياناتي',
  delete_child: 'حذف بيانات أحد أبنائي',
  export_data: 'الحصول على نسخة من بياناتي',
};

export const DATA_REQUEST_STATUS_LABELS: Record<DataRequestStatus, string> = {
  open: 'مفتوح',
  in_review: 'قيد المراجعة',
  completed: 'مكتمل',
  rejected: 'مرفوض',
};

export const requestDataSchema = z
  .object({
    kind: z.enum(DATA_REQUEST_KINDS, 'اختر نوع الطلب'),
    childId: z.uuid('اختر الابن').optional(),
    note: z.string().trim().max(1000, 'الملاحظة طويلة (الحد 1000 حرف)').optional(),
  })
  .refine((v) => v.kind !== 'delete_child' || v.childId !== undefined, {
    message: 'اختر الابن المراد حذف بياناته',
    path: ['childId'],
  });

export const resolveDataRequestSchema = z
  .object({
    requestId: z.uuid('طلب غير صالح'),
    status: z.enum(['in_review', 'completed', 'rejected'], 'حالة غير صالحة'),
    note: z.string().trim().max(1000, 'الملاحظة طويلة (الحد 1000 حرف)').optional(),
  })
  .refine((v) => v.status !== 'rejected' || (v.note !== undefined && v.note !== ''), {
    message: 'اكتب سبب الرفض',
    path: ['note'],
  });
