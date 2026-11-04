import { describe, expect, it } from 'vitest';

import { cairoLocalToIso, cairoToday, isoToCairoLocal } from './cairo-time';

describe('cairoLocalToIso', () => {
  it('يحوّل توقيت القاهرة الشتوي (UTC+2)', () => {
    expect(cairoLocalToIso('2027-01-15T18:00')).toBe('2027-01-15T16:00:00.000Z');
  });

  it('يحوّل توقيت القاهرة الصيفي (UTC+3)', () => {
    expect(cairoLocalToIso('2027-07-15T18:00')).toBe('2027-07-15T15:00:00.000Z');
  });

  it('يرفض صيغة أو تاريخًا غير صالح', () => {
    expect(cairoLocalToIso('')).toBeNull();
    expect(cairoLocalToIso('2027-02-30T10:00')).toBeNull();
    expect(cairoLocalToIso('2027-01-15 18:00')).toBeNull();
    expect(cairoLocalToIso('2027-13-01T10:00')).toBeNull();
  });
});

describe('cairoToday', () => {
  it('يعطي تاريخ القاهرة لا UTC (بعد منتصف الليل بتوقيت القاهرة)', () => {
    expect(cairoToday(new Date('2026-11-03T22:30:00Z'))).toBe('2026-11-04');
  });
});

describe('isoToCairoLocal', () => {
  it('يعكس cairoLocalToIso', () => {
    const iso = cairoLocalToIso('2026-11-10T09:00');
    expect(iso).not.toBeNull();
    expect(isoToCairoLocal(iso)).toBe('2026-11-10T09:00');
  });
  it('فارغ أو فاسد = نص فارغ', () => {
    expect(isoToCairoLocal(null)).toBe('');
    expect(isoToCairoLocal('x')).toBe('');
  });
});
