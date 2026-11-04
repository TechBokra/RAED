import { z } from 'zod';

/** كود ربط المستخدم بولي أمره: 8 رموز (حروف كبيرة وأرقام 2–9). يُقبل مع مسافات أو شرطة أو أحرف صغيرة. */
export function normalizeLinkCode(input: string): string {
  return input.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export const linkCodeSchema = z.object({
  code: z
    .string()
    .transform(normalizeLinkCode)
    .pipe(z.string().regex(/^[A-Z2-9]{8}$/, 'الكود 8 رموز (حروف وأرقام). تأكد منه مع ابنك.')),
});

/** يعرض الكود بشرطة في المنتصف لسهولة القراءة: ABCD-EFGH. */
export function formatLinkCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}

/** رسالة لكل حالة ترجعها دوال الربط في القاعدة. */
export const LINK_STATUS_MESSAGES: Record<string, string> = {
  invalid: 'الكود غير صحيح أو سبق استعماله. اطلب من ابنك كودًا جديدًا.',
  expired: 'انتهت صلاحية الكود. اطلب من ابنك كودًا جديدًا.',
  already_linked: 'هذا الحساب مرتبط بولي أمر بالفعل.',
  throttled: 'محاولات كثيرة. انتظر ساعة ثم جرّب مجددًا.',
};
