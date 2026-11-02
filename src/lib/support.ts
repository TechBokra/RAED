/**
 * بريد الدعم من متغير البيئة فقط (AI-BRIEF 2.1: لا بيانات مكتوبة في الكود).
 * يرجع null إن لم يُضبط، فتعرض الشاشة حالة صادقة بدل بريد مخترع.
 */
export function getSupportEmail(
  env: Record<string, string | undefined> = process.env,
): string | null {
  const value = env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim();
  if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null;
  return value;
}
