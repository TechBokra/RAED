import { z } from 'zod';

/** حالات حجز الورشة كما في القاعدة، بعبارات مفهومة لولي الأمر والإدارة. */
export const WORKSHOP_BOOKING_STATUS_LABELS = {
  pending_payment: 'بانتظار الدفع',
  awaiting_verification: 'بانتظار تأكيد الإدارة',
  confirmed: 'مؤكد',
  cancelled: 'ملغى',
} as const;

export type WorkshopBookingStatus = keyof typeof WORKSHOP_BOOKING_STATUS_LABELS;

export const WORKSHOP_PAYMENT_METHOD_LABELS = {
  instapay: 'إنستاباي',
  vodafone_cash: 'فودافون كاش',
} as const;

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .optional()
    .transform((v) => (v ? v : undefined));

/** حقول الموعد المشتركة بين الإضافة والتعديل. `startsAt` لحظة ISO جاهزة (تحويل توقيت القاهرة في الإجراء). */
const sessionFields = {
  startsAt: z.iso.datetime('موعد غير صالح'),
  durationMinutes: z.coerce
    .number('المدة غير صالحة')
    .int('المدة بالدقائق')
    .min(15, 'المدة 15 دقيقة على الأقل')
    .max(480, 'المدة لا تتجاوز 8 ساعات'),
  capacity: z.coerce
    .number('العدد غير صالح')
    .int('العدد صحيح')
    .min(1, 'مقعد واحد على الأقل')
    .max(500, 'الحد 500 مقعد'),
  priceEgp: z.coerce
    .number('السعر غير صالح')
    .min(0, 'السعر لا يقل عن صفر')
    .max(100000, 'السعر مرتفع جدًا'),
  /** القائم على الورشة: حساب من فريق الإدارة أو المشرفين (تتحقق القاعدة من صلاحيته). */
  hostId: z.uuid('اختر القائم على الورشة'),
  guest: optionalText(120, 'اسم الضيف طويل (الحد 120 حرفًا)'),
  guestBio: optionalText(500, 'نبذة الضيف طويلة (الحد 500 حرف)'),
};

function guestNeedsName(v: { guest: string | undefined; guestBio: string | undefined }) {
  return !(v.guestBio && !v.guest);
}
const GUEST_MESSAGE = { message: 'اكتب اسم الضيف مع نبذته', path: ['guest'] };

export const addWorkshopSessionSchema = z
  .object({ offeringId: z.uuid('ورشة غير صالحة'), ...sessionFields })
  .refine(guestNeedsName, GUEST_MESSAGE);

export const updateWorkshopSessionSchema = z
  .object({ sessionId: z.uuid('موعد غير صالح'), ...sessionFields })
  .refine(guestNeedsName, GUEST_MESSAGE);

export const cancelWorkshopSessionSchema = z.object({
  sessionId: z.uuid('موعد غير صالح'),
  reason: z.string().trim().min(3, 'اكتب سبب الإلغاء').max(300, 'السبب طويل (الحد 300 حرف)'),
});

export const decideWorkshopBookingSchema = z.object({
  bookingId: z.uuid('حجز غير صالح'),
  decision: z.enum(['approve', 'reject'], 'قرار غير صالح'),
  note: z.string().trim().max(500, 'الملاحظة طويلة (الحد 500 حرف)').optional(),
});

export const cancelWorkshopBookingSchema = z.object({
  bookingId: z.uuid('حجز غير صالح'),
  reason: z.string().trim().min(3, 'اكتب سبب الإلغاء').max(300, 'السبب طويل (الحد 300 حرف)'),
});

/** يرسل ولي الأمر طريقة الدفع والإيصال لحجز بعينه. */
export const submitWorkshopReceiptSchema = z.object({
  bookingId: z.uuid('حجز غير صالح'),
  method: z.enum(['instapay', 'vodafone_cash'], 'اختر طريقة الدفع'),
});

export const bookWorkshopSchema = z.object({
  sessionId: z.uuid('موعد غير صالح'),
  childId: z.uuid('اختر الابن').optional(),
});

export const cancelOwnBookingSchema = z.object({ bookingId: z.uuid('حجز غير صالح') });

// ── تصفية الكتالوج في الإدارة (لتقصير الصفحة) ──────────────────────

export type CatalogFilter = {
  kind?: 'workshop' | 'consultation' | undefined;
  status?: 'draft' | 'published' | undefined;
  q?: string | undefined;
};

type Filterable = {
  kind: string;
  status: string;
  title: string;
  category: string | null;
  goal: string | null;
};

/** يصفّي العناصر بالنوع والحالة والبحث النصي (في العنوان والتصنيف والهدف)، ثم يقسّمها صفحات. */
export function pageCatalog<T extends Filterable>(
  items: readonly T[],
  filter: CatalogFilter,
  page: number,
  pageSize: number,
): { items: T[]; total: number; pages: number; page: number } {
  const q = filter.q?.trim().toLowerCase();
  const matched = items.filter((o) => {
    if (filter.kind && o.kind !== filter.kind) return false;
    if (filter.status && o.status !== filter.status) return false;
    if (q) {
      const hay = `${o.title} ${o.category ?? ''} ${o.goal ?? ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const pages = Math.max(1, Math.ceil(matched.length / pageSize));
  const current = Math.min(Math.max(1, Math.floor(page) || 1), pages);
  return {
    items: matched.slice((current - 1) * pageSize, current * pageSize),
    total: matched.length,
    pages,
    page: current,
  };
}
