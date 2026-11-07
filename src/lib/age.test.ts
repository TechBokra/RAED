import { describe, expect, it } from 'vitest';

import {
  ageBandFor,
  ageBandLabel,
  ageInYears,
  audienceGroupOfBand,
  audienceGroupOfRange,
} from './age';

describe('ageInYears', () => {
  it('يحسب السنوات الكاملة عند حدود يوم الميلاد', () => {
    expect(ageInYears('2018-11-03', '2026-11-03')).toBe(8);
    expect(ageInYears('2018-11-04', '2026-11-03')).toBe(7);
    expect(ageInYears('2018-02-28', '2026-03-01')).toBe(8);
  });
  it('يرفض تاريخًا غير صالح أو مستقبليًا', () => {
    expect(ageInYears('2018-02-30', '2026-11-03')).toBeNull();
    expect(ageInYears('not-a-date', '2026-11-03')).toBeNull();
    expect(ageInYears('2030-01-01', '2026-11-03')).toBeNull();
  });
});

describe('ageBandFor', () => {
  const today = '2026-11-03';
  it('يطابق حدود الفئات', () => {
    expect(ageBandFor('2020-11-03', today)).toBe('6-9'); // 6 بالضبط
    expect(ageBandFor('2020-11-04', today)).toBeNull(); // 5 سنوات
    expect(ageBandFor('2016-11-04', today)).toBe('6-9'); // 9
    expect(ageBandFor('2016-11-03', today)).toBe('10-12'); // 10
    expect(ageBandFor('2013-11-03', today)).toBe('13-15');
    expect(ageBandFor('2010-11-03', today)).toBe('16-18');
    expect(ageBandFor('2007-11-03', today)).toBeNull(); // 19
  });
});

describe('ageBandLabel', () => {
  it('تسمية عربية وحالة صادقة خارج الفئات', () => {
    expect(ageBandLabel('6-9')).toBe('٦–٩ سنوات');
    expect(ageBandLabel(null)).toMatch(/خارج/);
  });
});

describe('تقسيم الواجهة العامة (أقل من 15 / 15 فأكثر)', () => {
  it('الفئات حسب حدها الأدنى', () => {
    expect(audienceGroupOfBand('6-9')).toBe('under15');
    expect(audienceGroupOfBand('10-12')).toBe('under15');
    expect(audienceGroupOfBand('13-15')).toBe('under15');
    expect(audienceGroupOfBand('16-18')).toBe('from15');
    expect(audienceGroupOfBand(null)).toBeNull();
  });
  it('نطاق عرض: أقل من 15 أو 15 فأكثر أو للجميع', () => {
    expect(audienceGroupOfRange(6, 9)).toBe('under15');
    expect(audienceGroupOfRange(6, 14)).toBe('under15');
    expect(audienceGroupOfRange(15, 18)).toBe('from15');
    expect(audienceGroupOfRange(10, 18)).toBeNull();
    expect(audienceGroupOfRange(null, null)).toBeNull();
  });
});
