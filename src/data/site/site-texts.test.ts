import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  draft: false,
  draftFails: false,
  previewRows: [{ key: 'home.hero.title', value: 'مسودة' }] as Array<{
    key: string;
    value: string;
  }>,
  publicRows: [{ key: 'home.hero.title', value: 'منشور' }] as Array<{ key: string; value: string }>,
}));

vi.mock('server-only', () => ({}));
vi.mock('react', () => ({ cache: <T>(f: T) => f }));
vi.mock('next/headers', () => ({
  draftMode: async () => {
    if (h.draftFails) throw new Error('outside request');
    return { isEnabled: h.draft };
  },
}));
vi.mock('@/lib/public-cache', () => ({
  PUBLIC_TAGS: { siteTexts: 'site-texts' },
  cachedPublic: () => async () => h.publicRows,
}));
vi.mock('@/lib/supabase/public', () => ({ createPublicSupabase: () => null }));
vi.mock('@/lib/supabase/server', () => ({
  createServerSupabase: async () => ({
    from: () => ({ select: async () => ({ data: h.previewRows, error: null }) }),
  }),
}));

import { getSiteTextOverrides } from './site-texts';

describe('نصوص الموقع في وضع المعاينة', () => {
  beforeEach(() => {
    h.draft = false;
    h.draftFails = false;
  });

  it('خارج المعاينة: المنشور وحده من الذاكرة العامة', async () => {
    expect((await getSiteTextOverrides()).get('home.hero.title')).toBe('منشور');
  });

  it('أثناء المعاينة: يقرأ بجلسة المستخدم فتظهر المسودة', async () => {
    h.draft = true;
    expect((await getSiteTextOverrides()).get('home.hero.title')).toBe('مسودة');
  });

  it('خارج سياق الطلب: يعود للمنشور بلا خطأ', async () => {
    h.draftFails = true;
    expect((await getSiteTextOverrides()).get('home.hero.title')).toBe('منشور');
  });
});
