import { describe, expect, it } from 'vitest';

import { protectedPrefixFor } from '@/lib/auth/roles';

import {
  buildSitemapEntries,
  jsonLdScript,
  organizationJsonLd,
  PRIVATE_PATH_PREFIXES,
  PUBLIC_PAGES,
  seoBaseUrl,
} from './seo';

const ALL_ON = { 'page.faq': true, 'page.workshops': true } as const;

describe('seoBaseUrl (الفهرسة مقفولة افتراضيًا)', () => {
  it('لا فهرسة بلا SEO_INDEXING=on حتى لو العنوان مضبوط', () => {
    expect(seoBaseUrl('https://raed.example', undefined)).toBeNull();
    expect(seoBaseUrl('https://raed.example', '')).toBeNull();
    expect(seoBaseUrl('https://raed.example', 'true')).toBeNull();
  });

  it('on بلا عنوان صالح = مقفولة', () => {
    expect(seoBaseUrl(undefined, 'on')).toBeNull();
    expect(seoBaseUrl('not-a-url', 'on')).toBeNull();
  });

  it('on مع عنوان صالح تفتح', () => {
    expect(seoBaseUrl('https://raed.example/', 'on')).toBe('https://raed.example');
  });
});

describe('buildSitemapEntries', () => {
  it('الرئيسية بلا شرطة زائدة وباقي الصفحات بمساراتها', () => {
    const urls = buildSitemapEntries('https://raed.example', ALL_ON).map((e) => e.url);
    expect(urls).toContain('https://raed.example');
    expect(urls).toContain('https://raed.example/pricing');
    expect(urls).not.toContain('https://raed.example/');
  });

  it('الصفحة التي تخفيها الإدارة تسقط من الخريطة (وإلا تكون 404 مفهرسة)', () => {
    const urls = buildSitemapEntries('https://raed.example', {
      'page.faq': false,
      'page.workshops': true,
    }).map((e) => e.url);
    expect(urls).not.toContain('https://raed.example/faq');
    expect(urls).toContain('https://raed.example/workshops');
  });

  it('لا تاريخ تعديل مخترع في أي مدخل', () => {
    for (const e of buildSitemapEntries('https://raed.example', ALL_ON)) {
      expect(Object.keys(e).sort()).toEqual(['priority', 'url']);
    }
  });

  it('لا مسار محمي ولا خاص في الخريطة، ولا تكرار', () => {
    const paths = PUBLIC_PAGES.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const path of paths) {
      expect(protectedPrefixFor(path), path).toBeUndefined();
      expect(
        PRIVATE_PATH_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`)),
        path,
      ).toBe(false);
    }
  });
});

describe('PRIVATE_PATH_PREFIXES', () => {
  it('تشمل كل بادئة محمية بالدور (لا انحراف عن roles.ts)', () => {
    for (const p of ['/account', '/student', '/member', '/instructor', '/admin']) {
      expect(PRIVATE_PATH_PREFIXES).toContain(p);
    }
  });
});

describe('organizationJsonLd', () => {
  const ld = organizationJsonLd('https://raed.example');

  it('اسم وعنوان وشعار فقط: بلا هاتف أو بريد أو حسابات مخترعة', () => {
    const text = JSON.stringify(ld);
    expect(text).toContain('https://raed.example/icon.png');
    expect(text).not.toMatch(/telephone|email|address|sameAs|aggregateRating|review/i);
  });

  it('الموقع ينسب نفسه إلى المؤسسة', () => {
    const graph = ld['@graph'] as Array<Record<string, unknown>>;
    expect(graph.map((n) => n['@type'])).toEqual(['Organization', 'WebSite']);
    expect(graph[1]?.['publisher']).toEqual({ '@id': 'https://raed.example/#organization' });
  });
});

describe('jsonLdScript', () => {
  it('يهرّب < فلا يُغلق الوسم من داخل قيمة', () => {
    expect(jsonLdScript({ a: '</script><b>' })).not.toContain('<');
  });
});
