import { describe, expect, it } from 'vitest';

import { parseCsv, toCsv } from './csv';

describe('CSV', () => {
  it('اقتباسات وفواصل وأسطر داخل الخلية', () => {
    const rows = parseCsv('أ,ب\n"س, ص","سطر1\nسطر2"\n"قال ""نعم""",x\n');
    expect(rows).toEqual([
      ['أ', 'ب'],
      ['س, ص', 'سطر1\nسطر2'],
      ['قال "نعم"', 'x'],
    ]);
  });

  it('يكتشف الفاصلة المنقوطة (Excel بالعربية) ويتجاوز BOM', () => {
    expect(parseCsv('﻿أ;ب\r\n1;2\r\n')).toEqual([
      ['أ', 'ب'],
      ['1', '2'],
    ]);
  });

  it('الكتابة ثم القراءة تعيد نفس البيانات (مع BOM)', () => {
    const data = [
      ['عنوان', 'نص'],
      ['س', 'فيه "اقتباس", وفاصلة\nوسطر'],
    ];
    const csv = toCsv(data);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(parseCsv(csv)).toEqual(data);
  });
});
