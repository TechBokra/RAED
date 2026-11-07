import { describe, expect, it } from 'vitest';

import { sessionReportSchema } from './schemas';

const id = '11111111-1111-4111-8111-111111111111';

describe('sessionReportSchema', () => {
  it('الحضور يتطلب التفاعل وتحقق الأهداف', () => {
    expect(sessionReportSchema.safeParse({ sessionId: id, attendance: 'present' }).success).toBe(
      false,
    );
    expect(
      sessionReportSchema.safeParse({
        sessionId: id,
        attendance: 'present',
        participation: '4',
        objectivesMet: 'met',
      }).success,
    ).toBe(true);
  });
  it('الغياب لا يتطلب شيئًا آخر', () => {
    expect(sessionReportSchema.safeParse({ sessionId: id, attendance: 'absent' }).success).toBe(
      true,
    );
  });
  it('يرفض تفاعلًا خارج 1–5 وملخصًا أطول من الحد', () => {
    expect(
      sessionReportSchema.safeParse({
        sessionId: id,
        attendance: 'present',
        participation: '6',
        objectivesMet: 'met',
      }).success,
    ).toBe(false);
    expect(
      sessionReportSchema.safeParse({
        sessionId: id,
        attendance: 'absent',
        summary: 'x'.repeat(4001),
      }).success,
    ).toBe(false);
  });
  it('ملاحظة التكييف اختيارية وحدها 1000 حرف', () => {
    expect(
      sessionReportSchema.safeParse({
        sessionId: id,
        attendance: 'absent',
        adaptationNote: 'استبدلتُ المثال بقصة من حياة الطفل',
      }).success,
    ).toBe(true);
    expect(
      sessionReportSchema.safeParse({
        sessionId: id,
        attendance: 'absent',
        adaptationNote: 'x'.repeat(1001),
      }).success,
    ).toBe(false);
  });
});
