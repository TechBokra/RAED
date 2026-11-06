import { describe, expect, it } from 'vitest';

import {
  type BundleProgram,
  findBundleProgram,
  getCurriculumBundle,
  parseCurriculumBundle,
  planProgramImport,
} from './curriculum-bundle';

describe('حزمة المنهج المرفقة', () => {
  const bundle = getCurriculumBundle();

  it('أربعة برامج بفئاتها، لكل منها 72 جلسة بمواضع 1..72 متتالية', () => {
    expect(bundle.map((p) => p.ageBand)).toEqual(['6-9', '10-12', '13-15', '16-18']);
    for (const p of bundle) {
      expect(p.sessions.map((s) => s.position)).toEqual(
        Array.from({ length: 72 }, (_, i) => i + 1),
      );
    }
  });

  it('كل برنامج يغطي المجالات الخمسة وفي كل مجال جلسات', () => {
    for (const p of bundle) {
      const used = new Set(p.sessions.map((s) => s.domain));
      expect([...used].sort()).toEqual([...p.domains].sort());
      expect(used.size).toBe(5);
    }
  });

  it('كل باقة (أول 12 وأول 36 جلسة) تغطي المحاور الخمسة', () => {
    for (const p of bundle) {
      for (const n of [12, 36]) {
        const domains = new Set(p.sessions.filter((s) => s.position <= n).map((s) => s.domain));
        expect(domains.size, `${p.ageBand} أول ${n}`).toBe(5);
      }
    }
  });

  it('لا عناوين مكررة داخل البرنامج', () => {
    for (const p of bundle) {
      const titles = p.sessions.map((s) => s.title);
      expect(new Set(titles).size).toBe(titles.length);
    }
  });

  it('ثلاث خطط (12 و36 و72) بسعر الجلسة المعتمد 600 و500 و450', () => {
    for (const p of bundle) {
      expect(p.plans.map((x) => [x.sessionsCount, x.pricePerSession])).toEqual([
        [12, 600],
        [36, 500],
        [72, 450],
      ]);
    }
  });

  it('أعداد المجالات في كل فئة مطابقة لوثائق المشروع', () => {
    const count = (slug: string) => {
      const out: Record<string, number> = {};
      for (const s of findBundleProgram(slug)?.sessions ?? [])
        out[s.domain] = (out[s.domain] ?? 0) + 1;
      return out;
    };
    expect(count('psych-social-6-9')).toEqual({
      psychological: 18,
      social: 18,
      religious: 12,
      personal: 12,
      health: 12,
    });
    expect(count('all-10-12')).toEqual({
      psychological: 16,
      social: 14,
      religious: 14,
      personal: 14,
      health: 14,
    });
    expect(count('all-13-15')).toEqual({
      psychological: 14,
      social: 14,
      religious: 14,
      personal: 16,
      health: 14,
    });
    expect(count('all-16-18')).toEqual({
      psychological: 13,
      social: 13,
      religious: 14,
      personal: 18,
      health: 14,
    });
  });

  it('أول جلستين في 6-9 هما أول نفسية وأول اجتماعية (التناوب محفوظ)', () => {
    const first = findBundleProgram('psych-social-6-9')?.sessions.slice(0, 2);
    expect(first?.map((s) => s.domain)).toEqual(['psychological', 'social']);
  });
});

describe('parseCurriculumBundle', () => {
  it('يرفض جلسة بلا أهداف فرعية', () => {
    const bad = structuredClone(getCurriculumBundle()) as BundleProgram[];
    const first = bad[0]?.sessions[0];
    if (first) first.subGoals = [];
    expect(() => parseCurriculumBundle(bad)).toThrow();
  });

  it('يرفض مجالًا غير معروف', () => {
    const bad = structuredClone(getCurriculumBundle());
    const first = bad[0]?.sessions[0] as { domain: string } | undefined;
    if (first) first.domain = 'sports';
    expect(() => parseCurriculumBundle(bad)).toThrow();
  });
});

describe('planProgramImport', () => {
  const program = getCurriculumBundle()[1] as BundleProgram;

  it('قاعدة فارغة: يستورد كل شيء', () => {
    const r = planProgramImport(program, { positions: new Set(), planSessionCounts: new Set() });
    expect(r.sessions).toHaveLength(72);
    expect(r.plans.map((p) => p.priceTotal)).toEqual([7200, 18000, 32400]);
  });

  it('لا يلمس الموجود ويكمل الناقص فقط', () => {
    const r = planProgramImport(program, {
      positions: new Set([1, 2, 3]),
      planSessionCounts: new Set([12]),
    });
    expect(r.sessions).toHaveLength(69);
    expect(r.sessions[0]?.position).toBe(4);
    expect(r.plans.map((p) => p.sessionsCount)).toEqual([36, 72]);
  });

  it('مكتمل: لا شيء للاستيراد', () => {
    const r = planProgramImport(program, {
      positions: new Set(program.sessions.map((s) => s.position)),
      planSessionCounts: new Set([12, 36, 72]),
    });
    expect(r.sessions).toHaveLength(0);
    expect(r.plans).toHaveLength(0);
  });
});
