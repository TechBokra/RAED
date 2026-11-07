import { beforeEach, describe, expect, it, vi } from 'vitest';

let forwarded = '1.1.1.1';
vi.mock('next/headers', () => ({
  headers: () => Promise.resolve(new Headers({ 'x-forwarded-for': forwarded })),
}));
vi.mock('server-only', () => ({}));

import { ACTION_LIMITS, actionAllowed } from './action-rate-limit';
import { clientKeyFromHeaders, resetRateLimits } from './rate-limit';

beforeEach(() => {
  resetRateLimits();
  forwarded = '1.1.1.1';
});

describe('actionAllowed', () => {
  it('يسمح حتى الحد ثم يمنع، لكل عنوان على حدة', async () => {
    const { limit } = ACTION_LIMITS.signIn;
    for (let i = 0; i < limit; i += 1) expect(await actionAllowed('signIn')).toBe(true);
    expect(await actionAllowed('signIn')).toBe(false);
    forwarded = '2.2.2.2';
    expect(await actionAllowed('signIn')).toBe(true);
  });

  it('كل نطاق له عدّاده المستقل', async () => {
    for (let i = 0; i < ACTION_LIMITS.signIn.limit + 1; i += 1) await actionAllowed('signIn');
    expect(await actionAllowed('signUp')).toBe(true);
  });
});

describe('clientKeyFromHeaders', () => {
  it('أول عنوان في السلسلة، وunknown إن غاب', () => {
    expect(clientKeyFromHeaders(new Headers({ 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }))).toBe(
      '9.9.9.9',
    );
    expect(clientKeyFromHeaders(new Headers())).toBe('unknown');
  });
});
