import { describe, expect, it } from 'vitest';

import {
  cleanText,
  normalizeForKey,
  parseBand,
  parseEnum,
  parseIntCell,
  parseIsoDate,
  parseYesNo,
  toLatinDigits,
  toLines,
} from './cells';

describe('تطبيع الخلايا', () => {
  it('الأرقام العربية والفارسية تصير لاتينية', () => {
    expect(toLatinDigits('٢٠٢٧-٠٣-١٥ ۱۲')).toBe('2027-03-15 12');
  });

  it('النص: أسطر موحّدة ومحارف تحكم تُزال', () => {
    expect(cleanText('  أ\r\nب‏\u0007  ')).toBe('أ\nب');
    expect(cleanText(null)).toBe('');
  });

  it('مفتاح المقارنة يتجاهل التشكيل والهمزات والمسافات المتكررة', () => {
    expect(normalizeForKey('  أَحْمَد   إلى ')).toBe(normalizeForKey('احمد الي'));
  });

  it('الأسطر تُقسَّم وتُنقّى', () => {
    expect(toLines(' أ \n\n ب \r\n')).toEqual(['أ', 'ب']);
  });

  it('نعم/لا بصيغ متعددة والفارغ غير محدد', () => {
    expect(parseYesNo('نعم')).toEqual({ ok: true, value: true });
    expect(parseYesNo('YES')).toEqual({ ok: true, value: true });
    expect(parseYesNo('لا')).toEqual({ ok: true, value: false });
    expect(parseYesNo('')).toEqual({ ok: true, value: null });
    expect(parseYesNo('ربما').ok).toBe(false);
  });

  it('الفئة العمرية بصيغ شتى، والتاريخ المحوَّل يُرفض بوضوح', () => {
    expect(parseBand('6-9')).toEqual({ ok: true, value: '6-9' });
    expect(parseBand('١٠ إلى ١٢ سنة')).toEqual({ ok: true, value: '10-12' });
    expect(parseBand('')).toEqual({ ok: true, value: null });
    expect(parseBand('2026-10-12').ok).toBe(false);
    expect(parseBand('7-9').ok).toBe(false);
  });

  it('الأعداد بحدود', () => {
    expect(parseIntCell('٥', 1, 9, 'س')).toEqual({ ok: true, value: 5 });
    expect(parseIntCell('', 1, 9, 'س')).toEqual({ ok: true, value: null });
    expect(parseIntCell('10', 1, 9, 'س').ok).toBe(false);
    expect(parseIntCell('1.5', 1, 9, 'س').ok).toBe(false);
  });

  it('التواريخ: صيغة وصحة', () => {
    expect(parseIsoDate('2027/03/15', 'ت')).toEqual({ ok: true, value: '2027-03-15' });
    expect(parseIsoDate('2027-02-30', 'ت').ok).toBe(false);
    expect(parseIsoDate('15-03-2027', 'ت').ok).toBe(false);
  });

  it('التعداد بالتسمية العربية أو المعرّف', () => {
    const labels = { a: 'نفسي', b: 'اجتماعي' } as const;
    expect(parseEnum('نفسي', labels, 'م')).toEqual({ ok: true, value: 'a' });
    expect(parseEnum('B', labels, 'م')).toEqual({ ok: true, value: 'b' });
    expect(parseEnum('x', labels, 'م').ok).toBe(false);
  });
});
