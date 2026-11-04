import { describe, expect, it } from 'vitest';

import { firstName, formatCairoDateTime, formatDayMonth, formatEgp } from './format';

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
