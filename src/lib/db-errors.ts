import { log } from './log';
import { fail, type Result, UNEXPECTED_ERROR } from './result';

const ARABIC = /[؀-ۿ]/;

/**
 * رسالة آمنة للمستخدم من خطأ قاعدة بيانات.
 *
 * رسائل قيود الأعمال التي نكتبها في مُشغِّلات ودوال القاعدة (SQLSTATE 23514 و42501) عربية ومقصودة
 * للمستخدم فتُعرض. أي شيء آخر (رسائل Postgres/RLS الإنجليزية، أخطاء غير متوقعة) يُستبدل برسالة عامة
 * لئلا تتسرب تفاصيل داخلية. الفحص «تحتوي حروفًا عربية» يمنع عرض رسالة RLS الإنجليزية الافتراضية.
 */
export function dbUserMessage(error: { code?: string | undefined; message: string }): string {
  const intended = error.code === '23514' || error.code === '42501';
  return intended && ARABIC.test(error.message) ? error.message : UNEXPECTED_ERROR;
}

/** يسجّل خطأ القاعدة على الخادم (الرمز فقط، بلا تفاصيل) ويُرجع فشلًا برسالة آمنة للمستخدم. */
export function dbFail(
  label: string,
  error: { code?: string | undefined; message: string },
): Result<never> {
  log.error(label, { code: error.code });
  return fail(dbUserMessage(error));
}
