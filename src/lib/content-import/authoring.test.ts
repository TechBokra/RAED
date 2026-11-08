import { describe, expect, it } from 'vitest';

import { bandOfProgram, planAuthoring, summarizeAuthoring } from './authoring';
import type { ChallengeValue, SessionValue } from './kinds/curriculum';

const session = (program: string, position: number): SessionValue => ({
  program,
  position,
  domain: 'personal',
  title: `جلسة ${position}`,
  mainGoal: 'هدف',
  subGoals: [],
  coreActivity: null,
  appliedChallenge: null,
});

const challenge = (
  program: string,
  position: number,
  type: ChallengeValue['type'],
  difficulty: 1 | 2 | 3,
): ChallengeValue => ({
  program,
  position,
  type,
  difficulty,
  prompt: 'سؤال',
  options: ['أ', 'ب'],
  correct: 0,
  explanation: null,
});

describe('خطة التأليف', () => {
  it('تستخرج النطاق من رمز البرنامج', () => {
    expect(bandOfProgram('all-10-12')).toBe('10-12');
    expect(bandOfProgram('all-6-9')).toBe('6-9');
    expect(bandOfProgram('custom')).toBeNull();
  });

  it('الناقص = الهدف − الموجود، ولا يقل عن صفر، ويُتجاهل برنامج مجهول النطاق', () => {
    const rows = planAuthoring(
      [session('all-10-12', 1), session('all-10-12', 2), session('x', 1)],
      [challenge('all-10-12', 1, 'sequence', 2), challenge('all-10-12', 1, 'sequence', 2)],
    );
    expect(rows).toHaveLength(4);
    const seq1 = rows.find((r) => r.position === 1 && r.type === 'sequence');
    expect(seq1).toMatchObject({ target: 1, existing: 2, missing: 0 });
    const seq2 = rows.find((r) => r.position === 2 && r.type === 'sequence');
    expect(seq2).toMatchObject({ existing: 0, missing: 1 });
  });

  it('لا يحسب نوعًا بصعوبة مختلفة ضمن الموجود', () => {
    const rows = planAuthoring(
      [session('all-16-18', 3)],
      [challenge('all-16-18', 3, 'situation', 2)],
    );
    const sit = rows.find((r) => r.type === 'situation');
    expect(sit).toMatchObject({ difficulty: 3, existing: 0, missing: 1 });
  });

  it('الملخص يجمع حسب النطاق والنوع والصعوبة', () => {
    const rows = planAuthoring(
      [session('all-6-9', 1), session('all-6-9', 2)],
      [challenge('all-6-9', 1, 'sequence', 1)],
    );
    const sum = summarizeAuthoring(rows);
    const seq = sum.find((s) => s.type === 'sequence');
    expect(seq).toEqual({
      band: '6-9',
      type: 'sequence',
      difficulty: 1,
      target: 2,
      existing: 1,
      missing: 1,
    });
  });
});
