import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { formOptional, formString, parseInput } from './forms';

function fd(entries: Record<string, string | Blob>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

describe('formString', () => {
  it('يرجع النص كما هو ويرجع فارغًا للغائب', () => {
    expect(formString(fd({ a: ' x ' }), 'a')).toBe(' x ');
    expect(formString(fd({}), 'a')).toBe('');
  });
  it('لا يقبل ملفًا كنص', () => {
    expect(formString(fd({ a: new Blob(['x']) }), 'a')).toBe('');
  });
});

describe('formOptional', () => {
  it('undefined للغائب والفارغ والمسافات', () => {
    expect(formOptional(fd({}), 'a')).toBeUndefined();
    expect(formOptional(fd({ a: '' }), 'a')).toBeUndefined();
    expect(formOptional(fd({ a: '   ' }), 'a')).toBeUndefined();
  });
  it('يحافظ على القيمة الأصلية دون قص', () => {
    expect(formOptional(fd({ a: ' x ' }), 'a')).toBe(' x ');
  });
});

describe('parseInput', () => {
  const schema = z.object({ name: z.string().min(2, 'الاسم قصير') });

  it('يُرجع البيانات عند النجاح', () => {
    expect(parseInput(schema, { name: 'سلمى' })).toEqual({ success: true, data: { name: 'سلمى' } });
  });

  it('يُرجع فشلًا برسالة الخطأ واسم الحقل', () => {
    expect(parseInput(schema, { name: 'س' })).toEqual({
      success: false,
      error: 'الاسم قصير',
      field: 'name',
    });
  });
});
