import { describe, expect, it } from 'vitest';

import { fillPipeline, PIPELINE_STEPS, pipelineProgress, trainerStepSchema } from './pipeline';

const id = '11111111-1111-4111-8111-111111111111';

describe('fillPipeline / pipelineProgress', () => {
  it('الناقص يظهر لم تبدأ وبالترتيب', () => {
    const steps = fillPipeline([
      { step: 'documents', status: 'passed', score: null, note: null, recordedAt: 'x' },
      { step: 'initial_test', status: 'passed', score: 80, note: null, recordedAt: 'x' },
    ]);
    expect(steps.map((s) => s.step)).toEqual(PIPELINE_STEPS.map((s) => s.key));
    const p = pipelineProgress(steps);
    expect(p.passed).toBe(2);
    expect(p.complete).toBe(false);
    expect(p.next?.step).toBe('interview');
  });

  it('اكتمال الست', () => {
    const steps = fillPipeline(
      PIPELINE_STEPS.map((s) => ({
        step: s.key,
        status: 'passed',
        score: s.test ? 90 : null,
        note: null,
        recordedAt: 'x',
      })),
    );
    expect(pipelineProgress(steps)).toMatchObject({ passed: 6, complete: true, next: null });
  });

  it('حالة مجهولة تُعامل كلم تبدأ', () => {
    const steps = fillPipeline([
      { step: 'interview', status: 'weird', score: null, note: null, recordedAt: 'x' },
    ]);
    expect(steps.find((s) => s.step === 'interview')?.status).toBe('pending');
  });
});

describe('trainerStepSchema', () => {
  it('اختبار ناجح يحتاج درجة ≥ 70', () => {
    expect(
      trainerStepSchema.safeParse({ instructorId: id, step: 'initial_test', status: 'passed' })
        .success,
    ).toBe(false);
    expect(
      trainerStepSchema.safeParse({
        instructorId: id,
        step: 'initial_test',
        status: 'passed',
        score: '69',
      }).success,
    ).toBe(false);
    expect(
      trainerStepSchema.safeParse({
        instructorId: id,
        step: 'initial_test',
        status: 'passed',
        score: '70',
      }).success,
    ).toBe(true);
  });

  it('رسوب بدرجة ناجحة مرفوض', () => {
    expect(
      trainerStepSchema.safeParse({
        instructorId: id,
        step: 'final_test',
        status: 'failed',
        score: '75',
      }).success,
    ).toBe(false);
    expect(
      trainerStepSchema.safeParse({
        instructorId: id,
        step: 'final_test',
        status: 'failed',
        score: '40',
      }).success,
    ).toBe(true);
  });

  it('غير الاختبار لا يحتاج درجة، والإعادة بلا درجة', () => {
    expect(
      trainerStepSchema.safeParse({ instructorId: id, step: 'interview', status: 'passed' })
        .success,
    ).toBe(true);
    expect(
      trainerStepSchema.safeParse({ instructorId: id, step: 'initial_test', status: 'pending' })
        .success,
    ).toBe(true);
  });

  it('مرحلة أو مدرب غير صالح', () => {
    expect(
      trainerStepSchema.safeParse({ instructorId: id, step: 'nope', status: 'passed' }).success,
    ).toBe(false);
    expect(
      trainerStepSchema.safeParse({ instructorId: 'x', step: 'interview', status: 'passed' })
        .success,
    ).toBe(false);
  });
});
