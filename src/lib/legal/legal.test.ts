import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { LEGAL_DOCS, LEGAL_ORDER } from './index';
import { REVIEW_STATUS, UPDATED_AT, VERSION } from './meta';

describe('المستندات القانونية', () => {
  it('كل مستند في الترتيب ومعرّفه يطابق مفتاحه، وله صفحة فعلية', () => {
    expect(new Set(LEGAL_ORDER).size).toBe(Object.keys(LEGAL_DOCS).length);
    for (const slug of LEGAL_ORDER) {
      expect(LEGAL_DOCS[slug].slug).toBe(slug);
      expect(existsSync(join(process.cwd(), 'src/app', slug, 'page.tsx'))).toBe(true);
    }
  });

  it('معرّفات الأقسام فريدة وغير فارغة داخل كل مستند (للروابط الداخلية)', () => {
    for (const doc of Object.values(LEGAL_DOCS)) {
      const ids = doc.sections.map((s) => s.id);
      expect(new Set(ids).size, doc.slug).toBe(ids.length);
      for (const s of doc.sections) {
        expect(s.id).toMatch(/^[a-z][a-z-]*$/);
        expect(s.heading.trim().length, `${doc.slug}/${s.id}`).toBeGreaterThan(0);
        expect(s.body.length, `${doc.slug}/${s.id}`).toBeGreaterThan(0);
      }
    }
  });

  it('لا بنود قائمة فارغة ولا نص مؤقت (TODO/lorem/[...])', () => {
    for (const doc of Object.values(LEGAL_DOCS)) {
      const text = JSON.stringify(doc);
      expect(text, doc.slug).not.toMatch(/TODO|lorem|\[\s*\.\.\.\s*\]|XXX/i);
      for (const s of doc.sections) {
        for (const b of s.body) if (typeof b !== 'string') expect(b.length).toBeGreaterThan(0);
      }
    }
  });

  it('بيانات النسخة صالحة', () => {
    expect(VERSION).toMatch(/^\d+\.\d+$/);
    expect(UPDATED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(['draft', 'approved']).toContain(REVIEW_STATUS);
  });

  it('قواعد التأجيل في الشروط تطابق قواعد النظام (٢٤ ساعة ومرتان)', () => {
    const terms = JSON.stringify(LEGAL_DOCS.terms);
    expect(terms).toContain('أربع وعشرين ساعة');
    expect(terms).toContain('طلبان');
  });
});
