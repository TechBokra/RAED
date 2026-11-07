import { describe, expect, it } from 'vitest';

import {
  bandNote,
  dedupePlans,
  describePlan,
  formatMonths,
  monthlyPrice,
  type OutlineSession,
  planBenefits,
  planCoverage,
  savingPercent,
  tierSlotIndex,
} from './plan-detail';

// منهج اختبار صريح داخل الاختبار فقط: 1–4 نفسي/اجتماعي، 5–6 ديني وصحي.
const outline: OutlineSession[] = [
  { position: 1, domain: 'psychological' },
  { position: 2, domain: 'social' },
  { position: 3, domain: 'psychological' },
  { position: 4, domain: 'social' },
  { position: 5, domain: 'religious' },
  { position: 6, domain: 'health' },
];

describe('planCoverage', () => {
  it('أول N جلسة فقط، بترتيب المجالات الثابت وعدّها', () => {
    const c = planCoverage(outline, 4);
    expect(c?.domains.map((d) => [d.domain, d.count])).toEqual([
      ['psychological', 2],
      ['social', 2],
    ]);
    expect(c?.coversAll).toBe(false);
  });

  it('باقة بعدد المنهج كله تغطي الكل', () => {
    expect(planCoverage(outline, 6)?.coversAll).toBe(true);
    expect(planCoverage(outline, 99)?.coversAll).toBe(true);
  });

  it('بلا منهج: null', () => {
    expect(planCoverage([], 3)).toBeNull();
  });
});

describe('describePlan', () => {
  it('يذكر العدد والمدة والمجالات من البيانات، ولا يذكر عناوين جلسات', () => {
    const text = describePlan({ sessionsCount: 4, durationMonths: 3 }, planCoverage(outline, 4));
    expect(text).toContain('جلسة، مدة كل جلسة');
    expect(text).toContain('المجالين النفسي والاجتماعي');
    expect(text).not.toContain('«');
    expect(text).not.toContain('المنهج كاملًا');
  });

  it('باقة كاملة: يقول «المنهج كاملًا» مع الخمسة إن وُجدت', () => {
    const text = describePlan({ sessionsCount: 6, durationMonths: 18 }, planCoverage(outline, 6));
    expect(text).toContain('المنهج كاملًا');
  });

  it('بلا تغطية: وصف العدد والمدة فقط، دون ادعاء', () => {
    const text = describePlan({ sessionsCount: 12, durationMonths: 3 }, null);
    expect(text).not.toContain('«');
    expect(text).not.toContain('تغطي');
  });
});

describe('formatMonths', () => {
  it('صيغ العدد العربية', () => {
    expect(formatMonths(1)).toBe('شهر واحد');
    expect(formatMonths(2)).toBe('شهران');
    expect(formatMonths(3)).toContain('أشهر');
    expect(formatMonths(18)).toContain('شهرًا');
  });
});

describe('savingPercent / monthlyPrice', () => {
  const plans = [
    { sessionsCount: 12, priceTotal: 7200 },
    { sessionsCount: 36, priceTotal: 18000 },
    { sessionsCount: 72, priceTotal: 32400 },
  ];
  it('التوفير مقارنة بأقصر باقة، وبلا توفير للأقصر نفسها', () => {
    expect(savingPercent(plans[0] as (typeof plans)[number], plans)).toBeNull();
    expect(savingPercent(plans[1] as (typeof plans)[number], plans)).toBe(17);
    expect(savingPercent(plans[2] as (typeof plans)[number], plans)).toBe(25);
  });
  it('لا توفير عند تساوي سعر الجلسة', () => {
    const same = [
      { sessionsCount: 10, priceTotal: 1000 },
      { sessionsCount: 20, priceTotal: 2000 },
    ];
    expect(savingPercent(same[1] as (typeof same)[number], same)).toBeNull();
  });
  it('المقابل الشهري', () => {
    expect(monthlyPrice({ priceTotal: 7200, durationMonths: 3 })).toBe(2400);
    expect(monthlyPrice({ priceTotal: 100, durationMonths: 0 })).toBe(0);
  });
});

describe('tierSlotIndex', () => {
  it('الأولى أقصر والأخيرة أطول والوسطى للثانية', () => {
    expect([0, 1, 2].map((r) => tierSlotIndex(r, 3))).toEqual([0, 1, 2]);
    expect([0, 1].map((r) => tierSlotIndex(r, 2))).toEqual([0, 2]);
    expect(tierSlotIndex(0, 1)).toBe(0);
    expect(tierSlotIndex(3, 4)).toBe(2);
  });
});

describe('bandNote', () => {
  const plans = [{ sessionsCount: 4 }, { sessionsCount: 6 }];
  it('تنبّه حين تبدأ مجالات بعد أقصر باقة', () => {
    const note = bandNote(plans, outline);
    expect(note).toContain('الديني والصحي');
  });
  it('لا ملاحظة حين تغطي الأقصر كل المجالات', () => {
    expect(bandNote([{ sessionsCount: 6 }, { sessionsCount: 12 }], outline)).toBeNull();
  });
  it('لا ملاحظة بلا منهج أو بباقة واحدة', () => {
    expect(bandNote(plans, [])).toBeNull();
    expect(bandNote([{ sessionsCount: 4 }], outline)).toBeNull();
  });
});

describe('planBenefits', () => {
  it('سطر استفادة لكل مجال تغطيه الباقة بترتيب ثابت', () => {
    const lines = planBenefits(planCoverage(outline, 4));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^النفسي:/);
    expect(lines[1]).toMatch(/^الاجتماعي:/);
  });
  it('الباقة الكاملة تذكر المجالات التي في المنهج', () => {
    expect(planBenefits(planCoverage(outline, 6))).toHaveLength(4);
  });
  it('بلا تغطية: لا شيء', () => {
    expect(planBenefits(null)).toEqual([]);
  });
});

describe('dedupePlans', () => {
  const p = (name: string, sessionsCount: number, priceTotal: number) => ({
    name,
    sessionsCount,
    durationMonths: 3,
    priceTotal,
  });
  it('يحذف المتطابق ويُبقي الأولى بترتيبها', () => {
    const list = [p('أ', 12, 100), p('أ', 12, 100), p('ب', 36, 300), p('ب', 36, 300)];
    expect(dedupePlans(list)).toEqual([p('أ', 12, 100), p('ب', 36, 300)]);
  });
  it('يُبقي المختلف سعرًا حتى لو تشابه الاسم', () => {
    expect(dedupePlans([p('أ', 12, 100), p('أ', 12, 120)])).toHaveLength(2);
  });
});
