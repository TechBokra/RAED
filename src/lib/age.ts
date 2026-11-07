import type { Database } from '@/types/supabase';

export type AgeBand = Database['public']['Enums']['age_band'];

/** العمر بالسنوات الكاملة. يرجع null لتاريخ غير صالح أو في المستقبل. */
export function ageInYears(birthDate: string, today: string): number | null {
  const re = /^(\d{4})-(\d{2})-(\d{2})$/;
  const b = re.exec(birthDate);
  const t = re.exec(today);
  if (!b || !t) return null;
  const [by, bm, bd] = [Number(b[1]), Number(b[2]), Number(b[3])];
  const [ty, tm, td] = [Number(t[1]), Number(t[2]), Number(t[3])];
  const probe = new Date(Date.UTC(by, bm - 1, bd));
  if (
    probe.getUTCFullYear() !== by ||
    probe.getUTCMonth() !== bm - 1 ||
    probe.getUTCDate() !== bd
  ) {
    return null;
  }
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age < 0 ? null : age;
}

/** نفس منطق `age_band_for` في القاعدة (الفئات: 6–9، 10–12، 13–15، 16–18). */
export function ageBandFor(birthDate: string, today: string): AgeBand | null {
  const age = ageInYears(birthDate, today);
  if (age === null) return null;
  if (age >= 6 && age <= 9) return '6-9';
  if (age >= 10 && age <= 12) return '10-12';
  if (age >= 13 && age <= 15) return '13-15';
  if (age >= 16 && age <= 18) return '16-18';
  return null;
}

const BAND_LABELS: Record<AgeBand, string> = {
  '6-9': '٦–٩ سنوات',
  '10-12': '١٠–١٢ سنة',
  '13-15': '١٣–١٥ سنة',
  '16-18': '١٦–١٨ سنة',
};

export function ageBandLabel(band: AgeBand | null): string {
  return band ? BAND_LABELS[band] : 'خارج الفئات العمرية الحالية';
}

/**
 * التقسيم العام المعروض للزوار: «أقل من 15» و«15 فأكثر» فقط (الفئات الأربع داخلية للمنهج والقياس).
 * الفئة 13–15 تتجاوز الحد بسنة واحدة؛ تُحسب بحدها الأدنى فتقع في «أقل من 15».
 */
export type AudienceGroup = 'under15' | 'from15';

export const AUDIENCE_LABELS: Record<AudienceGroup, string> = {
  under15: 'أقل من 15 سنة',
  from15: '15 سنة فأكثر',
};

export function audienceGroupOfBand(band: AgeBand | null): AudienceGroup | null {
  if (!band) return null;
  return band === '16-18' ? 'from15' : 'under15';
}

/** من أعمار عرض (ورشة/استشارة): أقل من 15 فقط، 15 فأكثر فقط، أو null = مناسب للجميع. */
export function audienceGroupOfRange(min: number | null, max: number | null): AudienceGroup | null {
  if (min === null || max === null) return null;
  if (max < 15) return 'under15';
  if (min >= 15) return 'from15';
  return null;
}
