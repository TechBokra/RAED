import { describe, expect, it } from 'vitest';
import { formatCairoDateTime, formatEgp } from './format';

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
