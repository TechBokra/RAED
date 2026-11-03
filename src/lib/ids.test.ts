import { describe, expect, it } from 'vitest';

import { isUuid } from './ids';

describe('isUuid', () => {
  it('يقبل UUID صحيحًا بأي حالة أحرف', () => {
    expect(isUuid('3f2b8c1e-5d4a-4e7b-9a6c-1b2d3e4f5a6b')).toBe(true);
    expect(isUuid('3F2B8C1E-5D4A-4E7B-9A6C-1B2D3E4F5A6B')).toBe(true);
  });
  it('يرفض الشكل الخاطئ والقيم غير النصية', () => {
    expect(isUuid('')).toBe(false);
    expect(isUuid('not-a-uuid')).toBe(false);
    expect(isUuid('----------------------------------------')).toBe(false);
    expect(isUuid('3f2b8c1e5d4a4e7b9a6c1b2d3e4f5a6b')).toBe(false);
    expect(isUuid(undefined)).toBe(false);
    expect(isUuid(42)).toBe(false);
  });
});
