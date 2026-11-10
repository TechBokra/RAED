import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const exchange = vi.fn();
const getUser = vi.fn();
const maybeSingle = vi.fn();
let client: unknown = null;

vi.mock('@/lib/supabase/server', () => ({ createServerSupabase: async () => client }));

import { exchangeConfirmationCode } from './confirm';

beforeEach(() => {
  vi.clearAllMocks();
  client = {
    auth: { exchangeCodeForSession: exchange, getUser },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  };
  exchange.mockResolvedValue({ error: null });
  getUser.mockResolvedValue({ data: { user: { id: 'u1' } } });
  maybeSingle.mockResolvedValue({ data: { role: 'guardian' } });
});

describe('exchangeConfirmationCode', () => {
  it('بلا رمز أو بلا خدمة: null دون محاولة', async () => {
    expect(await exchangeConfirmationCode(null, '/account')).toBeNull();
    client = null;
    expect(await exchangeConfirmationCode('c', '/account')).toBeNull();
    expect(exchange).not.toHaveBeenCalled();
  });

  it('رمز منتهٍ أو مكرر: null', async () => {
    exchange.mockResolvedValue({ error: { message: 'expired' } });
    expect(await exchangeConfirmationCode('c', '/account')).toBeNull();
  });

  it('المسار الداخلي المطلوب يُحفظ', async () => {
    expect(await exchangeConfirmationCode('c', '/account/children')).toBe('/account/children');
  });

  it('مسار خارجي مطلوب يُهمَل ويُوجَّه لصفحة دور المستخدم (لا إعادة توجيه مفتوحة)', async () => {
    const r = await exchangeConfirmationCode('c', 'https://evil.example/x');
    expect(r).not.toContain('evil');
    expect(r?.startsWith('/')).toBe(true);
  });

  it('بلا ملف شخصي: الجذر', async () => {
    maybeSingle.mockResolvedValue({ data: null });
    expect(await exchangeConfirmationCode('c', 'https://evil.example')).toBe('/');
  });
});
