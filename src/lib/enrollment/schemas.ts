import { z } from 'zod';

/** أيام الأسبوع بأرقام ISO (الإثنين=1 … الأحد=7) كما تتوقعها دالة توليد الجلسات في القاعدة. */
export const WEEKDAYS = [
  { value: 6, label: 'السبت' },
  { value: 7, label: 'الأحد' },
  { value: 1, label: 'الإثنين' },
  { value: 2, label: 'الثلاثاء' },
  { value: 3, label: 'الأربعاء' },
  { value: 4, label: 'الخميس' },
  { value: 5, label: 'الجمعة' },
] as const;

export const createEnrollmentSchema = z.object({
  childId: z.uuid('اختر الابن'),
  planId: z.uuid('اختر الخطة'),
  // نموذج التقسيط اختياري (يغيب = دفعة كاملة). المتاح منه تحدده القاعدة وقت الإنشاء.
  schemeId: z.uuid('نموذج الأقساط غير صالح').optional(),
  day: z.coerce.number().int().min(1, 'اختر اليوم').max(7, 'اختر اليوم'),
  time: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'اختر الوقت المناسب'),
  // اختياري. الصيغة فقط هنا؛ صلاحية الكود وحسابه من القاعدة (لا نكشف سببًا محددًا للرفض).
  discountCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,32}$/, 'كود الخصم غير صالح أو منتهي')
    .optional(),
});

export const PAYMENT_METHODS = ['instapay', 'vodafone_cash'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  instapay: 'إنستاباي',
  vodafone_cash: 'فودافون كاش',
};

/** حد 4 ميجا: حد جسم الطلب في Vercel ≈ 4.5 ميجا. الحاوية نفسها تقبل 8 ميجا. */
export const RECEIPT_MAX_BYTES = 4 * 1024 * 1024;

const RECEIPT_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

export const receiptMethodSchema = z.object({
  enrollmentId: z.uuid('اشتراك غير صالح'),
  method: z.enum(PAYMENT_METHODS, 'اختر طريقة الدفع'),
});

export const installmentReceiptSchema = z.object({
  installmentId: z.uuid('قسط غير صالح'),
  method: z.enum(PAYMENT_METHODS, 'اختر طريقة الدفع'),
});

/** يتحقق من الملف ويرجع امتداده الآمن، أو رسالة الخطأ. الامتداد يُشتق من النوع لا من اسم الملف. */
export function checkReceiptFile(
  file: { size: number; type: string } | null,
): { ok: true; ext: string } | { ok: false; error: string } {
  if (!file || file.size === 0) return { ok: false, error: 'اختر صورة الإيصال' };
  if (file.size > RECEIPT_MAX_BYTES) {
    return { ok: false, error: 'حجم الملف أكبر من 4 ميجا. صغّر الصورة وحاول مرة أخرى.' };
  }
  const ext = RECEIPT_TYPES[file.type];
  if (!ext) return { ok: false, error: 'الملف يجب أن يكون صورة (JPG أو PNG أو WebP) أو PDF.' };
  return { ok: true, ext };
}

/** إعدادات الدفع التي يديرها الإداري (قيم تجارية تُقرأ من القاعدة لا من الكود). */
export const paymentSettingsSchema = z.object({
  instapay: z.string().trim().max(60, 'القيمة طويلة جدًا').optional(),
  vodafoneCash: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^01[0-9]{9}$/.test(v), 'رقم فودافون كاش من 11 رقمًا يبدأ بـ01'),
});

export const PAYMENT_SETTING_KEYS = {
  instapay: 'payment.instapay',
  vodafoneCash: 'payment.vodafone_cash',
} as const;
