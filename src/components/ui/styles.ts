/** أنماط واجهة مشتركة (Tailwind). مصدر واحد لشكل الحقول والأزرار والبطاقات في المنصة. */

/** حقل إدخال/قائمة/منطقة نص بالحجم العادي. */
export const inputClass =
  'w-full rounded-xl border border-raed-green/20 bg-white px-4 py-3 text-sm text-raed-green outline-none transition focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30 aria-[invalid=true]:border-red-500';

/** حقل مدمج داخل جداول وقوائم الإدارة. */
export const compactInputClass =
  'w-full rounded-lg border border-raed-green/20 bg-white px-3 py-1.5 text-sm outline-none focus:border-raed-orange focus:ring-2 focus:ring-raed-orange/30';

/** زر الإجراء الرئيسي (برتقالي) بعرض المحتوى. */
export const primaryButton =
  'rounded-xl bg-raed-orange px-5 py-2.5 text-sm font-bold text-raed-green transition hover:bg-raed-orange/90 disabled:cursor-not-allowed disabled:opacity-50';

/** زر الإجراء الرئيسي بعرض كامل (نماذج الدخول والتسجيل). */
export const primaryButtonBlock = `${primaryButton} w-full px-4 py-3 text-base`;

/** زر ثانوي بحدود. */
export const secondaryButton =
  'rounded-xl border border-raed-green/30 px-5 py-2.5 text-sm font-semibold text-raed-green transition hover:bg-raed-sand/50 disabled:cursor-not-allowed disabled:opacity-50';

/** أزرار صغيرة لقوائم الإدارة. */
export const smallPrimaryButton =
  'rounded-lg bg-raed-green px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-raed-green-light disabled:cursor-not-allowed disabled:opacity-50';
export const smallSecondaryButton =
  'rounded-lg border border-raed-green/30 px-3 py-1.5 text-sm font-semibold text-raed-green transition hover:bg-raed-sand/50 disabled:cursor-not-allowed disabled:opacity-50';

/** بطاقة أبيض بحدود خفيفة. */
export const cardClass = 'rounded-2xl border border-raed-green/10 bg-white p-6';
