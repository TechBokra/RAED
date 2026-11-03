import { describe, expect, it } from 'vitest';

import { getSupportEmail } from './support';

describe('getSupportEmail', () => {
  it('يرجع null عند غياب المتغير', () => {
    expect(getSupportEmail({})).toBeNull();
  });
  it('يرجع null عند قيمة غير صالحة', () => {
    expect(getSupportEmail({ NEXT_PUBLIC_SUPPORT_EMAIL: 'ليس بريدا' })).toBeNull();
  });
  it('يرجع البريد بعد تنظيف المسافات', () => {
    expect(getSupportEmail({ NEXT_PUBLIC_SUPPORT_EMAIL: ' a@b.co ' })).toBe('a@b.co');
  });
});
