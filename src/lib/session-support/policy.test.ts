import { describe, expect, it } from 'vitest';

import { changePolicy, sortIncidents } from './policy';

const NOW = Date.parse('2027-01-10T10:00:00Z');
const inHours = (h: number) => new Date(NOW + h * 3600_000).toISOString();

describe('changePolicy', () => {
  it('يسمح لجلسة بعد أكثر من 24 ساعة دون استنفاد الحد', () => {
    expect(changePolicy({ status: 'scheduled', scheduledAt: inHours(48) }, false, 0, NOW)).toEqual({
      canRequestChange: true,
      changeBlockedReason: null,
    });
  });

  it('يمنع قبل أقل من 24 ساعة', () => {
    const r = changePolicy({ status: 'scheduled', scheduledAt: inHours(23) }, false, 0, NOW);
    expect(r.canRequestChange).toBe(false);
    expect(r.changeBlockedReason).toContain('24 ساعة');
  });

  it('يمنع بعد استنفاد المرتين', () => {
    const r = changePolicy({ status: 'confirmed', scheduledAt: inHours(100) }, false, 2, NOW);
    expect(r.canRequestChange).toBe(false);
  });

  it('يمنع مع طلب معلّق أو جلسة مكتملة أو بلا موعد', () => {
    expect(
      changePolicy({ status: 'scheduled', scheduledAt: inHours(48) }, true, 0, NOW)
        .canRequestChange,
    ).toBe(false);
    expect(
      changePolicy({ status: 'completed', scheduledAt: inHours(48) }, false, 0, NOW)
        .canRequestChange,
    ).toBe(false);
    expect(
      changePolicy({ status: 'pending', scheduledAt: null }, false, 0, NOW).canRequestChange,
    ).toBe(false);
  });
});

describe('sortIncidents', () => {
  const mk = (id: string, status: string, severity: string, createdAt: string) => ({
    id,
    status,
    severity,
    createdAt,
  });

  it('العاجل غير المحلول أولًا، ثم العادي، ثم المحلول الأحدث أولًا', () => {
    const sorted = sortIncidents([
      mk('resolved-old', 'resolved', 'urgent', '2027-01-01T00:00:00Z'),
      mk('normal-open', 'open', 'normal', '2027-01-02T00:00:00Z'),
      mk('urgent-new', 'in_progress', 'urgent', '2027-01-05T00:00:00Z'),
      mk('urgent-old', 'open', 'urgent', '2027-01-03T00:00:00Z'),
      mk('resolved-new', 'resolved', 'normal', '2027-01-06T00:00:00Z'),
    ]);
    expect(sorted.map((i) => i.id)).toEqual([
      'urgent-old',
      'urgent-new',
      'normal-open',
      'resolved-new',
      'resolved-old',
    ]);
  });

  it('لا يغيّر المصفوفة الأصلية', () => {
    const input = [mk('a', 'resolved', 'normal', '1'), mk('b', 'open', 'urgent', '2')];
    sortIncidents(input);
    expect(input[0]?.id).toBe('a');
  });
});
