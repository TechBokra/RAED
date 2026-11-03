import { describe, expect, it } from 'vitest';

import { parsePublicEnv, parseServerEnv } from './env';

const url = 'https://abcd.supabase.co';
const key = 'sb_publishable_' + 'x'.repeat(20);

describe('parsePublicEnv', () => {
  it('يقبل رابطًا آمنًا ومفتاحًا', () => {
    expect(
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key }),
    ).toEqual({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key });
  });
  it('يرجع null عند الغياب', () => {
    expect(parsePublicEnv({})).toBeNull();
    expect(parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: url })).toBeNull();
  });
  it('يرفض http والرابط غير الصالح والمفتاح القصير', () => {
    expect(
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'http://a.co',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
      }),
    ).toBeNull();
    expect(
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: 'abc', NEXT_PUBLIC_SUPABASE_ANON_KEY: key }),
    ).toBeNull();
    expect(
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: 'short' }),
    ).toBeNull();
  });
});

describe('parseServerEnv', () => {
  it('يرجع null بلا service_role ويقبله إن وُجد', () => {
    expect(parseServerEnv({})).toBeNull();
    expect(parseServerEnv({ SUPABASE_SERVICE_ROLE_KEY: 'k'.repeat(30) })).not.toBeNull();
  });
});
