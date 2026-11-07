/**
 * ميثاق السلوك المهني للمدرب (قرار المالك 7 نوفمبر، المجموعة ٣).
 * رقم النسخة يطابق current_charter_version() في القاعدة؛ تغيير النص الجوهري يرفع النسخة في الموضعين
 * فيُطلب التوقيع من جديد. التوقيع يسجَّل بالتاريخ ولا يُمحى.
 */
export const CHARTER_VERSION = '1.0';

export type CharterClause = { title: string; text: string };

export const CHARTER_CLAUSES: readonly CharterClause[] = [
  {
    title: 'التواصل داخل المنصة فقط',
    text: 'لا أتواصل مع الطفل أو المراهق أو ولي أمره خارج منصة رائد بأي وسيلة، ولا أتبادل أرقام هواتف أو حسابات شخصية.',
  },
  {
    title: 'لا هدايا ولا أموال',
    text: 'لا أقبل ولا أقدّم هدايا أو أموالًا أو منافع لأي طفل أو أسرة، وأي عرض من هذا النوع أُبلغ به الإدارة.',
  },
  {
    title: 'لا تسجيل ولا تصوير خارج المنصة',
    text: 'لا أسجّل الطفل أو أصوّره بأي وسيلة خارج المنصة، ولا أحتفظ بأي مادة عنه، ولا أنشر شيئًا منه.',
  },
  {
    title: 'لا لقاءات فردية خارج الجلسة',
    text: 'لا ألتقي بالطفل أو أتحدث معه على انفراد خارج جلسته المجدولة على المنصة.',
  },
  {
    title: 'سلامة الطفل أولًا',
    text: 'أي قلق على سلامة طفل أو مراهق أرفعه فورًا كبلاغ عبر المنصة، ولا أحقق فيه بنفسي ولا أواجه أحدًا به، ولا أعد الطفل بكتمان ما يخبرني به إن كان فيه خطر.',
  },
  {
    title: 'الاحترام والمسؤولية',
    text: 'أتعامل مع كل طفل باحترام، ولا أستخدم عقابًا بدنيًا أو إهانة أو تخويفًا أو تمييزًا، وأبقى مسؤولًا عن حدود العلاقة المهنية في كل موقف.',
  },
] as const;

export type CharterStatus = {
  /** النسخة الموقّعة أو null إن لم يوقّع. */
  signedVersion: string | null;
  signedAt: string | null;
  moduleCompletedAt: string | null;
};

/** هل الميثاق موقّع بالنسخة الحالية؟ */
export function isCharterCurrent(status: Pick<CharterStatus, 'signedVersion'>): boolean {
  return status.signedVersion === CHARTER_VERSION;
}

/** هل استوفى المدرب شرطي حماية الطفل لاجتياز التدريب المشترك؟ */
export function safeguardingReady(status: CharterStatus): boolean {
  return isCharterCurrent(status) && status.moduleCompletedAt !== null;
}
