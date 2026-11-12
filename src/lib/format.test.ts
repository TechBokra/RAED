import { describe, expect, it } from 'vitest';

import {
  firstName,
  formatCairoDateTime,
  formatCairoShortDate,
  formatCairoWeekdayDate,
  formatCairoWeekdayDateTime,
  formatDayMonth,
  formatEgp,
  formatNumber,
} from './format';

describe('formatCairoDateTime', () => {
  it('يعرض بتوقيت القاهرة (UTC+2 شتاءً)', () => {
    // 10:00 UTC = 12:00 ظهرًا في القاهرة شتاءً
    expect(formatCairoDateTime('2026-11-03T10:00:00Z')).toContain('١٢:٠٠');
  });
  it('نص فارغ لتاريخ غير صالح', () => {
    expect(formatCairoDateTime('nope')).toBe('');
  });
});

describe('formatEgp', () => {
  it('يضيف الوحدة', () => {
    expect(formatEgp(7200)).toContain('جنيه');
  });
});

describe('firstName', () => {
  it('يرجع الاسم الأول ويتحمل الفراغات والقيم الفارغة', () => {
    expect(firstName('سلمى أحمد علي')).toBe('سلمى');
    expect(firstName('  سلمى  ')).toBe('سلمى');
    expect(firstName('')).toBe('');
    expect(firstName(null)).toBe('');
    expect(firstName(undefined)).toBe('');
  });
});

describe('formatDayMonth', () => {
  it('يعرض اليوم والشهر من تاريخ تقويمي', () => {
    expect(formatDayMonth('2026-11-07')).toContain('نوفمبر');
    expect(formatDayMonth('2026-11-07T22:00:00Z')).toBe(formatDayMonth('2026-11-07'));
  });
  it('تاريخ غير صالح: نص فارغ', () => {
    expect(formatDayMonth('x')).toBe('');
  });
});

describe('منسّقات التاريخ بتوقيت القاهرة (اليوم والقصير)', () => {
  it('يعرض اسم اليوم وبتوقيت القاهرة لا توقيت الجهاز', () => {
    // 2026-11-03T22:30Z = 04 نوفمبر 00:30 بتوقيت القاهرة (UTC+2)
    expect(formatCairoWeekdayDate('2026-11-03T22:30:00Z')).toContain('الأربعاء');
    expect(formatCairoWeekdayDate('2026-11-03T22:30:00Z')).toContain('٤');
    expect(formatCairoWeekdayDateTime('2026-11-03T22:30:00Z')).toContain('١٢:٣٠');
    expect(formatCairoShortDate('2026-11-03T22:30:00Z')).toContain('٤');
  });

  it('نص غير صالح = فارغ ليقرّر المستدعي البديل', () => {
    expect(formatCairoWeekdayDate('x')).toBe('');
    expect(formatCairoWeekdayDateTime('x')).toBe('');
    expect(formatCairoShortDate('x')).toBe('');
  });
});

describe('formatNumber', () => {
  it('أرقام عربية مع فاصل الآلاف', () => {
    expect(formatNumber(1234)).toBe(new Intl.NumberFormat('ar-EG').format(1234));
    expect(formatNumber(0)).toBe('٠');
    expect(formatNumber(15)).toBe('١٥');
  });
});
