import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  EDGES,
  groupOfTable,
  hasEdge,
  journeyHighlight,
  JOURNEYS,
  neighborhoodHighlight,
  NODE_BY_ID,
  NODES,
  TABLE_GROUPS,
} from './graph';

describe('طوبولوجيا الخريطة', () => {
  it('معرّفات العقد فريدة', () => {
    expect(new Set(NODES.map((n) => n.id)).size).toBe(NODES.length);
  });

  it('كل حافة تربط عقدتين موجودتين', () => {
    for (const [a, b] of EDGES) {
      expect(NODE_BY_ID.has(a), a).toBe(true);
      expect(NODE_BY_ID.has(b), b).toBe(true);
    }
  });

  it('كل زوجين متجاورين في أي رحلة هما حافة موجودة', () => {
    for (const journey of JOURNEYS) {
      for (const path of journey.paths) {
        path.slice(1).forEach((id, i) => {
          const from = path[i] ?? '';
          expect(hasEdge(from, id), `${journey.id}: ${from} → ${id}`).toBe(true);
        });
      }
    }
  });

  it('لا جدول في أكثر من مجموعة', () => {
    const all = Object.values(TABLE_GROUPS).flatMap((g) => g.tables);
    expect(new Set(all).size).toBe(all.length);
  });

  it('تظليل الرحلة يضم عقدها وحوافها فقط', () => {
    const challenges = JOURNEYS.find((j) => j.id === 'challenges');
    if (!challenges) throw new Error('رحلة التحديات مفقودة');
    const h = journeyHighlight(challenges);
    expect(h.nodes.has('g-challenges')).toBe(true);
    expect(h.nodes.has('g-site')).toBe(false);
  });

  it('تظليل الجوار يضم العقدة وجيرانها المباشرين', () => {
    const h = neighborhoodHighlight('a-storage');
    expect([...h.nodes].sort()).toEqual(['a-storage', 'v-dash']);
  });
});

describe('تغطية الجداول', () => {
  it('كل جدول ينشئه أي migration مصنَّف في مجموعة', () => {
    const dir = join(process.cwd(), 'supabase', 'migrations');
    const created = new Set<string>();
    for (const file of readdirSync(dir).filter((f) => f.endsWith('.sql'))) {
      const sql = readFileSync(join(dir, file), 'utf8');
      for (const m of sql.matchAll(/create table (?:if not exists )?public\.([a-z_]+)/gi)) {
        if (m[1]) created.add(m[1]);
      }
    }
    expect(created.size).toBeGreaterThan(30);
    const unclassified = [...created].filter((t) => !groupOfTable(t));
    expect(unclassified).toEqual([]);
  });
});
