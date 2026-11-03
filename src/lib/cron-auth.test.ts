import { describe, expect, it } from 'vitest';

import { isCronAuthorized } from './cron-auth';

const secret = 'a-long-enough-secret-value';

describe('isCronAuthorized', () => {
  it('يقبل الترويسة الصحيحة فقط', () => {
    expect(isCronAuthorized(`Bearer ${secret}`, secret)).toBe(true);
    expect(isCronAuthorized(`Bearer ${secret}x`, secret)).toBe(false);
    expect(isCronAuthorized(secret, secret)).toBe(false);
    expect(isCronAuthorized(null, secret)).toBe(false);
  });
  it('بلا سر أو بسر قصير يرفض دائمًا (لا مسار مفتوح بالخطأ)', () => {
    expect(isCronAuthorized('Bearer ', undefined)).toBe(false);
    expect(isCronAuthorized('Bearer short', 'short')).toBe(false);
    expect(isCronAuthorized('Bearer ', '')).toBe(false);
  });
});
