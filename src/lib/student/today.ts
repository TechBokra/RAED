/**
 * نصوص شاشة «اليوم» التي تتبع الحالة الفعلية للطفل. دالة نقية كي تُختبر؛ لا ادعاء إنجاز لم يحدث.
 */

export type TodayState =
  | { mode: 'weekly'; weekDone: number; goal: number; hasActivityToday: boolean }
  | { mode: 'daily'; challenge: 'pending' | 'answered' | 'none' };

export function todaySubtitle(state: TodayState): string {
  if (state.mode === 'weekly') {
    if (state.goal > 0 && state.weekDone >= state.goal) return 'حققت هدف هذا الأسبوع. أحسنت!';
    return state.hasActivityToday ? 'هذا نشاطك لليوم.' : 'لا نشاط جديد اليوم.';
  }
  if (state.challenge === 'answered') return 'أتممت تحدي اليوم. أحسنت!';
  return state.challenge === 'pending' ? 'تحدي اليوم ينتظرك.' : 'لا تحدي اليوم بعد.';
}

/** الاحتفال مرتبط بحالة حقيقية: هدف الأسبوع تحقق، أو تحدي اليوم أُجيب. */
export function isCelebrating(state: TodayState): boolean {
  if (state.mode === 'weekly') return state.goal > 0 && state.weekDone >= state.goal;
  return state.challenge === 'answered';
}
