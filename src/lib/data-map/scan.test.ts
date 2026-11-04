import { describe, expect, it } from 'vitest';

import {
  deriveCards,
  deriveFindings,
  formatAge,
  formatBytes,
  parseScan,
  type Scan,
  summarizeGroups,
} from './scan';

const base: Scan = {
  scanned_at: '2026-11-04T18:00:00Z',
  db: {
    size_bytes: 17_036_979,
    connections: 18,
    max_connections: 60,
    tables: 40,
    rls_tables: 40,
    policies: 108,
    buckets: 1,
    objects: 0,
  },
  tables: [
    { name: 'enrollments', rows: 30, bytes: 73_728 },
    { name: 'notifications', rows: 763, bytes: 24_576 },
    { name: 'brand_new_table', rows: 5, bytes: 8_192 },
  ],
  items: [
    { key: 'payments_awaiting', count: 0, oldest_hours: 0 },
    { key: 'join_requests_open', count: 14, oldest_hours: 100 },
    { key: 'incidents_open', count: 1, oldest_hours: 2 },
    { key: 'challenges_draft', count: 1008, oldest_hours: 0 },
  ],
};

describe('parseScan', () => {
  it('يقبل الشكل الصحيح ويرفض غيره', () => {
    expect(parseScan(base)).not.toBeNull();
    expect(parseScan({ ...base, db: null })).toBeNull();
    expect(parseScan(null)).toBeNull();
  });
});

describe('formatBytes / formatAge', () => {
  it('يختار الوحدة المناسبة', () => {
    expect(formatBytes(512)).toContain('B');
    expect(formatBytes(17_036_979)).toContain('MB');
  });
  it('يصوغ العمر', () => {
    expect(formatAge(0.2)).toBe('أقل من ساعة');
    expect(formatAge(26)).toContain('ساعة');
    expect(formatAge(72)).toContain('أيام');
  });
});

describe('deriveFindings', () => {
  const findings = deriveFindings(base);

  it('يتجاهل الأصفار', () => {
    expect(findings.find((f) => f.key === 'payments_awaiting')).toBeUndefined();
  });

  it('طلبات قديمة تتجاوز حدها تحذير، والحديثة معلومة', () => {
    expect(findings.find((f) => f.key === 'join_requests_open')?.severity).toBe('warn');
    expect(findings.find((f) => f.key === 'incidents_open')?.severity).toBe('info');
    expect(findings.find((f) => f.key === 'challenges_draft')?.severity).toBe('info');
  });

  it('التحذيرات أولًا', () => {
    expect(findings[0]?.severity).toBe('warn');
  });

  it('اتصالات قريبة من الحد وجداول بلا RLS تحذيران', () => {
    const risky = deriveFindings({
      ...base,
      db: { ...base.db, connections: 50, rls_tables: 39 },
    });
    expect(risky.map((f) => f.key)).toEqual(
      expect.arrayContaining(['connections_high', 'rls_missing']),
    );
    expect(risky.filter((f) => f.severity === 'warn').length).toBeGreaterThanOrEqual(2);
  });

  it('العنصر المجهول لا يكسر', () => {
    expect(() =>
      deriveFindings({ ...base, items: [{ key: 'unknown', count: 3, oldest_hours: 1 }] }),
    ).not.toThrow();
  });
});

describe('deriveCards', () => {
  it('المهام المفتوحة لا تشمل المعلومات (المسودات والإشعارات)', () => {
    const cards = deriveCards(base, deriveFindings(base));
    const tasks = cards.find((c) => c.id === 'tasks');
    expect(tasks?.value).toBe(new Intl.NumberFormat('ar-EG').format(15));
    expect(tasks?.warn).toBe(true);
  });

  it('بطاقة الإشعارات من عدد الصفوف الفعلي', () => {
    const cards = deriveCards(base, []);
    expect(cards.find((c) => c.id === 'notifications')?.value).toBe(
      new Intl.NumberFormat('ar-EG').format(763),
    );
  });
});

describe('summarizeGroups', () => {
  it('يجمّع الصفوف ويُظهر غير المصنَّف بدل إخفائه', () => {
    const groups = summarizeGroups(base);
    expect(groups.find((g) => g.id === 'g-enroll')?.rows).toBe(30);
    expect(groups.find((g) => g.id === 'unclassified')?.tables).toBe(1);
  });
});
