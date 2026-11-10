import type { MarketingKey } from './marketing';

/** نصوص جاهزة (مفتاح ← نص) تعبر من الخادم إلى مكوّنات المتصفح؛ الدوال لا تعبر هذا الحد. */
export type TextBag = Readonly<Record<string, string>>;

/** دالة نص فوق حقيبة جاهزة. موضع غائب = فارغ (يكشفه اختبار الرسم الكامل لكل مكوّن). */
export function bag(texts: TextBag): (key: MarketingKey) => string {
  return (key) => texts[key] ?? '';
}
