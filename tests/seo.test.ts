/**
 * حراس الظهور في محركات البحث: كل صفحة في خريطة الموقع لها ملف فعلي، و`robots` مقفول افتراضيًا
 * ويفتح بالمتغيرين معًا فقط، ولا يزحف إلى المسارات الخاصة.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import robots from '@/app/robots';
import { PRIVATE_PATH_PREFIXES, PUBLIC_PAGES } from '@/lib/site/seo';

afterEach(() => vi.unstubAllEnvs());

describe('خريطة الموقع', () => {
  it.each(PUBLIC_PAGES.map((p) => p.path))('%s له page.tsx فعلي', (path) => {
    const rel = path === '/' ? '' : path;
    expect(existsSync(join(process.cwd(), 'src/app', rel, 'page.tsx'))).toBe(true);
  });
});

describe('robots', () => {
  it('افتراضيًا يمنع كل شيء ولا يعلن خريطة', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://raed.example');
    vi.stubEnv('SEO_INDEXING', '');
    const r = robots();
    expect(r.rules).toEqual({ userAgent: '*', disallow: '/' });
    expect(r.sitemap).toBeUndefined();
  });

  it('مع SEO_INDEXING=on والعنوان: يسمح ويمنع الخاص ويعلن الخريطة', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://raed.example');
    vi.stubEnv('SEO_INDEXING', 'on');
    const r = robots();
    expect(r.sitemap).toBe('https://raed.example/sitemap.xml');
    expect(r.rules).toEqual({
      userAgent: '*',
      allow: '/',
      disallow: [...PRIVATE_PATH_PREFIXES],
    });
  });
});
