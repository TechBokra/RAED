import { beforeEach, describe, expect, it } from 'vitest';

import { allowRequest, clientKey, resetRateLimits } from './rate-limit';

beforeEach(resetRateLimits);

describe('allowRequest', () => {
  it('يسمح حتى الحد ثم يمنع داخل النافذة', () => {
    expect([1, 2, 3, 4].map(() => allowRequest('a', 3, 1000, 0))).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it('يبدأ نافذة جديدة بعد انتهاء المدة', () => {
    allowRequest('a', 1, 1000, 0);
    expect(allowRequest('a', 1, 1000, 500)).toBe(false);
    expect(allowRequest('a', 1, 1000, 1000)).toBe(true);
  });

  it('يفصل بين المفاتيح', () => {
    allowRequest('a', 1, 1000, 0);
    expect(allowRequest('b', 1, 1000, 0)).toBe(true);
  });
});

describe('clientKey', () => {
  it('يأخذ أول عنوان من x-forwarded-for', () => {
    const r = new Request('https://x.test', { headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' } });
    expect(clientKey(r)).toBe('1.2.3.4');
  });
  it('unknown عند الغياب', () => {
    expect(clientKey(new Request('https://x.test'))).toBe('unknown');
  });
});
