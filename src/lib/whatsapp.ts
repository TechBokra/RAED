import { normalizePhone } from '@/lib/phone';

/**
 * روابط واتساب (click-to-chat). لا نستعمل واجهة WhatsApp Business: الإدارة تضغط الزر فيفتح واتساب
 * برسالة جاهزة وتضغط «إرسال» بنفسها. الرقم أرقام دولية بلا + (انظر `normalizePhone`).
 */

/** رابط محادثة برسالة جاهزة. بلا رقم يفتح واتساب لاختيار جهة الاتصال. */
export function buildWhatsAppLink(phone: string | null | undefined, text: string): string {
  const digits = phone ? normalizePhone(phone) : null;
  const query = `text=${encodeURIComponent(text)}`;
  return digits ? `https://wa.me/${digits}?${query}` : `https://wa.me/?${query}`;
}

export type CredentialsMessageInput = {
  /** اسم المخاطَب في التحية (اختياري). */
  name?: string | undefined;
  identifier: string;
  password: string;
  /** رابط صفحة الدخول (اختياري). */
  loginUrl?: string | undefined;
  /** سطر إضافي بعد البيانات (مثل «هذا حساب الطالب سارة»). */
  note?: string | undefined;
};

/** نص رسالة بيانات الدخول المؤقتة. */
export function credentialsMessage(input: CredentialsMessageInput): string {
  const lines = [
    input.name ? `السلام عليكم ${input.name}،` : 'السلام عليكم،',
    'أهلًا بك في منصة رائد.',
    '',
    'بيانات دخولك:',
    ...(input.loginUrl ? [`رابط الدخول: ${input.loginUrl}`] : []),
    `المعرّف: ${input.identifier}`,
    `كلمة السر المؤقتة: ${input.password}`,
    ...(input.note ? ['', input.note] : []),
    '',
    'يرجى تغيير كلمة السر بعد أول دخول، وعدم مشاركتها مع أحد.',
  ];
  return lines.join('\n');
}
