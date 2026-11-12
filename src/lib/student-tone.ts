import type { AgeBand } from '@/lib/age';

/**
 * ثيم لوحة الطالب. «kid» لفئة 6–9 فقط (الشخصية الكبيرة وأركان وأهداف لمس أكبر).
 * من 10 سنوات «teen»: أهدأ وشخصية صغيرة. فئة غير معروفة تُعامل كأهدأ ثيم لا كأكثرها طفولية.
 */
export type StudentTone = 'kid' | 'teen';

export function studentTone(band: AgeBand | null): StudentTone {
  return band === '6-9' ? 'kid' : 'teen';
}
