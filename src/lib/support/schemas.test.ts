import { describe, expect, it } from 'vitest';
import {
  ALWAYS_URGENT,
  cairoLocalToIso,
  changeDecisionSchema,
  changeRequestSchema,
  feedbackSchema,
  incidentSchema,
} from './schemas';

const UUID = '3f2b8c1e-5d4a-4e7b-9a6c-1b2d3e4f5a6b';

describe('cairoLocalToIso', () => {
  it('يحوّل توقيت القاهرة الشتوي (UTC+2)', () => {
    expect(cairoLocalToIso('2027-01-15T18:00')).toBe('2027-01-15T16:00:00.000Z');
  });

  it('يحوّل توقيت القاهرة الصيفي (UTC+3)', () => {
    expect(cairoLocalToIso('2027-07-15T18:00')).toBe('2027-07-15T15:00:00.000Z');
  });

  it('يرفض صيغة أو تاريخًا غير صالح', () => {
    expect(cairoLocalToIso('')).toBeNull();
    expect(cairoLocalToIso('2027-02-30T10:00')).toBeNull();
    expect(cairoLocalToIso('2027-01-15 18:00')).toBeNull();
    expect(cairoLocalToIso('2027-13-01T10:00')).toBeNull();
  });
});

describe('incidentSchema', () => {
  it('يقبل بلاغًا صحيحًا ويضع الخطورة العادية افتراضيًا', () => {
    const r = incidentSchema.parse({
      sessionId: UUID,
      category: 'technical',
      description: 'انقطع الصوت طوال الجلسة',
    });
    expect(r.severity).toBe('normal');
  });

  it('يرفض وصفًا قصيرًا ونوعًا مجهولًا', () => {
    expect(
      incidentSchema.safeParse({ sessionId: UUID, category: 'other', description: 'قصير' }).success,
    ).toBe(false);
    expect(
      incidentSchema.safeParse({
        sessionId: UUID,
        category: 'x',
        description: 'وصف طويل بما يكفي هنا',
      }).success,
    ).toBe(false);
  });

  it('سلامة الطفل والقلق النفسي دائمًا عاجلان', () => {
    expect(ALWAYS_URGENT.has('child_safety')).toBe(true);
    expect(ALWAYS_URGENT.has('wellbeing_concern')).toBe(true);
    expect(ALWAYS_URGENT.has('technical')).toBe(false);
  });
});

describe('changeRequestSchema', () => {
  it('يقبل موعدًا وسببًا صحيحين', () => {
    expect(
      changeRequestSchema.safeParse({
        sessionId: UUID,
        proposedLocal: '2027-01-15T18:00',
        reason: 'سفر',
      }).success,
    ).toBe(true);
  });

  it('يرفض موعدًا ناقصًا وسببًا فارغًا', () => {
    expect(
      changeRequestSchema.safeParse({ sessionId: UUID, proposedLocal: '', reason: 'سفر' }).success,
    ).toBe(false);
    expect(
      changeRequestSchema.safeParse({
        sessionId: UUID,
        proposedLocal: '2027-01-15T18:00',
        reason: '  ',
      }).success,
    ).toBe(false);
  });
});

describe('feedbackSchema', () => {
  it('يحوّل التقييمات النصية إلى أرقام ضمن 1–5', () => {
    const r = feedbackSchema.parse({
      sessionId: UUID,
      understanding: '4',
      comfort: '5',
      wantsToContinue: 'yes',
    });
    expect(r.understanding).toBe(4);
    expect(r.comfort).toBe(5);
  });

  it('يرفض تقييمًا خارج النطاق', () => {
    expect(
      feedbackSchema.safeParse({
        sessionId: UUID,
        understanding: '6',
        comfort: '3',
        wantsToContinue: 'yes',
      }).success,
    ).toBe(false);
    expect(
      feedbackSchema.safeParse({
        sessionId: UUID,
        understanding: '0',
        comfort: '3',
        wantsToContinue: 'no',
      }).success,
    ).toBe(false);
  });
});

describe('changeDecisionSchema', () => {
  it('يقبل الموافقة والرفض فقط', () => {
    expect(changeDecisionSchema.safeParse({ requestId: UUID, decision: 'approve' }).success).toBe(
      true,
    );
    expect(changeDecisionSchema.safeParse({ requestId: UUID, decision: 'maybe' }).success).toBe(
      false,
    );
  });
});
