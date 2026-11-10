import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

let hdrs = new Headers();
vi.mock('next/headers', () => ({ headers: async () => hdrs }));

import { loginUrl, siteOrigin } from './site-url';

const set = (o: Record<string, string>) => {
  hdrs = new Headers(o);
};

beforeEach(() => set({}));

describe('siteOrigin / loginUrl', () => {
  it('يبني الأصل من المضيف ويفضّل x-forwarded-host', async () => {
    set({ host: 'internal.local', 'x-forwarded-host': 'raed.example' });
    expect(await siteOrigin()).toBe('https://raed.example');
    expect(await loginUrl()).toBe('https://raed.example/login');
  });

  it('http فقط إذا صرّح الوسيط به، وإلا https', async () => {
    set({ host: 'localhost:3000', 'x-forwarded-proto': 'http' });
    expect(await siteOrigin()).toBe('http://localhost:3000');
    set({ host: 'localhost:3000', 'x-forwarded-proto': 'ftp' });
    expect(await siteOrigin()).toBe('https://localhost:3000');
  });

  it.each(['', 'evil.com/path', 'a b.com', 'evil.com@bad.com', 'x.com:99999999', '<script>'])(
    'يرفض مضيفًا مشبوهًا «%s» (لا يدخل في رابط مرسَل)',
    async (host) => {
      set(host ? { host } : {});
      expect(await siteOrigin()).toBeUndefined();
      expect(await loginUrl()).toBeUndefined();
    },
  );
});
