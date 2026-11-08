/** تسميات عربية لواجهة الإدارة (بلا Zod ليصل ملف العميل بلا حزمة تحقق). */

/** قواعد النقاط التي يضبطها المالك من اللوحة (مفاتيح points_rules). */
export const POINTS_RULE_LABELS: Record<string, string> = {
  daily_challenge: 'إتمام تحدٍّ',
  mission_done: 'إتمام مهمة تطبيق',
  review_done: 'إتمام مراجعة',
  preview_done: 'إتمام التمهيد للجلسة القادمة',
  weekly_goal_met: 'تحقيق الهدف الأسبوعي',
  session_completed: 'حضور جلسة',
  session_feedback: 'تقييم جلسة',
};

/** الفئات العمرية لعبارات المرشد (الفارغ = كل الأعمار). */
export const PHRASE_BAND_LABELS: Record<string, string> = {
  '6-9': '6–9 سنوات',
  '10-12': '10–12 سنة',
  '13-15': '13–15 سنة',
  '16-18': '16–18 سنة',
};

export const PHRASE_CONTEXT_LABELS: Record<string, string> = {
  welcome: 'ترحيب',
  done: 'بعد إتمام نشاط',
  goal_met: 'بعد تحقيق الهدف الأسبوعي',
  session_day: 'يوم الجلسة',
  rest: 'يوم راحة',
};
