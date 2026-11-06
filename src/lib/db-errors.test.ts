import { describe, expect, it, vi } from 'vitest';

import { dbFail, dbUserMessage } from './db-errors';
import { UNEXPECTED_ERROR } from './result';

describe('dbUserMessage', () => {
  it('يعرض رسائل قيود الأعمال العربية (23514 و42501)', () => {
    expect(dbUserMessage({ code: '23514', message: 'كود الخصم غير صالح أو منتهي' })).toBe(
      'كود الخصم غير صالح أو منتهي',
    );
    expect(dbUserMessage({ code: '42501', message: 'ليس لديك صلاحية' })).toBe('ليس لديك صلاحية');
  });

  it('يخفي رسالة RLS الإنجليزية الافتراضية', () => {
    expect(
      dbUserMessage({ code: '42501', message: 'new row violates row-level security policy' }),
    ).toBe(UNEXPECTED_ERROR);
  });

  it('يخفي قيد check الإنجليزي وأي رمز آخر', () => {
    expect(dbUserMessage({ code: '23514', message: 'violates check constraint "x"' })).toBe(
      UNEXPECTED_ERROR,
    );
    expect(dbUserMessage({ code: '23505', message: 'مكرر' })).toBe(UNEXPECTED_ERROR);
    expect(dbUserMessage({ message: 'مشكلة' })).toBe(UNEXPECTED_ERROR);
  });
});

describe('dbFail', () => {
  it('يسجّل الرمز فقط ويُرجع رسالة آمنة', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = dbFail('x failed', { code: '42P01', message: 'relation "t" does not exist' });
    const entry = JSON.parse(String(spy.mock.calls[0]?.[0])) as { msg: string; ctx: unknown };
    expect(entry).toMatchObject({ msg: 'x failed', ctx: { code: '42P01' } });
    expect(r).toEqual({ success: false, error: UNEXPECTED_ERROR });
    spy.mockRestore();
  });
});
