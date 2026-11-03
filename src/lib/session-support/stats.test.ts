import { describe, expect, it } from 'vitest';

import { percent, summarizeFeedback } from './stats';

describe('summarizeFeedback', () => {
  it('بلا بيانات يرجع null لا أصفارًا', () => {
    expect(summarizeFeedback([])).toEqual({
      count: 0,
      avgUnderstanding: null,
      avgComfort: null,
      wantsContinuePct: null,
    });
  });

  it('يحسب المتوسطات ونسبة الرغبة في المتابعة', () => {
    const s = summarizeFeedback([
      { understanding: 5, comfort: 4, wantsToContinue: true },
      { understanding: 4, comfort: 4, wantsToContinue: true },
      { understanding: 3, comfort: 2, wantsToContinue: false },
    ]);
    expect(s.count).toBe(3);
    expect(s.avgUnderstanding).toBe(4);
    expect(s.avgComfort).toBe(3.3);
    expect(s.wantsContinuePct).toBe(67);
  });
});

describe('percent', () => {
  it('يقرّب ويتجنب القسمة على صفر', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBeNull();
    expect(percent(5, 5)).toBe(100);
  });
});
