import { describe, expect, it } from 'vitest';

import { fail, ok, UNEXPECTED_ERROR } from './result';

describe('Result', () => {
  it('ok يحمل البيانات', () => {
    expect(ok(5)).toEqual({ success: true, data: 5 });
  });
  it('fail يحمل رسالة عربية بلا حقل عند عدم تحديده', () => {
    expect(fail('رسالة')).toEqual({ success: false, error: 'رسالة' });
  });
  it('fail يربط الرسالة بحقل', () => {
    expect(fail('مطلوب', 'name')).toEqual({ success: false, error: 'مطلوب', field: 'name' });
  });
  it('رسالة الخطأ غير المتوقع عربية وعامة', () => {
    expect(UNEXPECTED_ERROR).toMatch(/[؀-ۿ]/);
  });
});
