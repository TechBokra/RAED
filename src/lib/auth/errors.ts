/**
 * يترجم أخطاء Supabase Auth لرسائل عربية مفهومة، دون كشف تفاصيل داخلية
 * ودون التمييز بين «بريد غير موجود» و«كلمة مرور خاطئة» (لا نسهّل تخمين الحسابات).
 */
export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case 'invalid_credentials':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'email_not_confirmed':
      return 'لم يتم تأكيد بريدك بعد. افتح رسالة التأكيد التي وصلتك.';
    case 'weak_password':
      return 'كلمة المرور ضعيفة. اختر كلمة أطول وأصعب في التخمين.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.';
    case 'signup_disabled':
      return 'التسجيل متوقف مؤقتًا.';
    default:
      return 'تعذّر إتمام العملية. حاول مرة أخرى.';
  }
}
