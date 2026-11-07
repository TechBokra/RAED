import { describe, expect, it } from 'vitest';

import {
  consentLabel,
  DEFAULT_RECORDING,
  expiredRecordings,
  parseRecordingConfig,
  recordingFormSchema,
  recordingNotice,
  type RecordingRow,
  retentionLabel,
  sessionIdFromRoom,
} from './policy';

const DAY = 24 * 60 * 60 * 1000;
const now = Date.parse('2026-11-20T12:00:00Z');
const SID = '3f2b1c4a-9d8e-4f7a-a1b2-c3d4e5f60718';

function rec(over: Partial<RecordingRow>): RecordingRow {
  return {
    id: 'r1',
    roomName: `raed-${SID}`,
    startedAt: new Date(now - 10 * DAY).toISOString(),
    durationSeconds: 2400,
    status: 'finished',
    ...over,
  };
}

describe('parseRecordingConfig', () => {
  it('افتراضيًا مغلق ومدته أسبوع', () => {
    expect(parseRecordingConfig(undefined)).toEqual(DEFAULT_RECORDING);
    expect(DEFAULT_RECORDING).toEqual({ enabled: false, retentionDays: 7 });
  });
  it('يقبل قيمة صالحة', () => {
    expect(parseRecordingConfig({ enabled: true, retentionDays: 14 })).toEqual({
      enabled: true,
      retentionDays: 14,
    });
  });
  it('التالف يرجع للمغلق لا للمفتوح', () => {
    expect(parseRecordingConfig({ enabled: 'yes', retentionDays: 7 })).toEqual(DEFAULT_RECORDING);
    expect(parseRecordingConfig({ enabled: true, retentionDays: 0 })).toEqual(DEFAULT_RECORDING);
    expect(parseRecordingConfig({ enabled: true, retentionDays: 500 })).toEqual(DEFAULT_RECORDING);
  });
});

describe('recordingFormSchema', () => {
  it('يقبل 1 و90 ويرفض خارجهما والكسور', () => {
    for (const d of ['1', '7', '90']) {
      expect(recordingFormSchema.safeParse({ enabled: 'true', retentionDays: d }).success).toBe(
        true,
      );
    }
    for (const d of ['0', '91', '7.5', 'abc', '']) {
      expect(recordingFormSchema.safeParse({ enabled: 'true', retentionDays: d }).success).toBe(
        false,
      );
    }
  });
});

describe('النصوص', () => {
  it('المدة بالعربية وخارج الخيارات بالأيام', () => {
    expect(retentionLabel(7)).toBe('أسبوع');
    expect(retentionLabel(30)).toBe('شهر');
    expect(retentionLabel(10)).toBe('10 أيام');
    expect(retentionLabel(45)).toBe('45 يومًا');
    expect(retentionLabel(1)).toBe('يوم واحد');
  });
  it('الإفصاح وجملة الموافقة يحملان المدة نفسها', () => {
    expect(recordingNotice(14)).toContain('أسبوعان');
    expect(consentLabel(14)).toContain('أسبوعان');
    expect(recordingNotice(45)).toContain('45 يومًا');
  });
});

describe('sessionIdFromRoom', () => {
  it('يستخرج رقم الجلسة من غرف رائد فقط', () => {
    expect(sessionIdFromRoom(`raed-${SID}`)).toBe(SID);
    expect(sessionIdFromRoom(`alrehla-${SID}`)).toBeNull();
    expect(sessionIdFromRoom('raed-xyz')).toBeNull();
    expect(sessionIdFromRoom('')).toBeNull();
  });
});

describe('expiredRecordings: ما يُحذف', () => {
  it('الأقدم من المدة يُحذف والأحدث لا', () => {
    const old = rec({ id: 'old', startedAt: new Date(now - 8 * DAY).toISOString() });
    const fresh = rec({ id: 'fresh', startedAt: new Date(now - 6 * DAY).toISOString() });
    expect(expiredRecordings([old, fresh], 7, now).map((r) => r.id)).toEqual(['old']);
  });
  it('المدة الأقصر تحذف أكثر', () => {
    const r = rec({ startedAt: new Date(now - 10 * DAY).toISOString() });
    expect(expiredRecordings([r], 30, now)).toHaveLength(0);
    expect(expiredRecordings([r], 7, now)).toHaveLength(1);
  });
});

describe('expiredRecordings: ما لا يُحذف أبدًا', () => {
  const ancient = new Date(now - 400 * DAY).toISOString();
  it('خارج غرف رائد', () => {
    expect(expiredRecordings([rec({ roomName: 'alrehla-1', startedAt: ancient })], 7, now)).toEqual(
      [],
    );
    expect(expiredRecordings([rec({ roomName: 'test-abc', startedAt: ancient })], 7, now)).toEqual(
      [],
    );
  });
  it('بلا تاريخ بداية أو بتاريخ تالف', () => {
    expect(expiredRecordings([rec({ startedAt: '' })], 7, now)).toEqual([]);
    expect(expiredRecordings([rec({ startedAt: 'nope' })], 7, now)).toEqual([]);
  });
  it('ما لا يزال يُسجَّل', () => {
    expect(expiredRecordings([rec({ status: 'in-progress', startedAt: ancient })], 7, now)).toEqual(
      [],
    );
  });
  it('مدة غير صالحة: لا شيء (صفر ليس «احذف الكل»)', () => {
    const r = rec({ startedAt: ancient });
    for (const d of [0, -1, 0.5, Number.NaN]) {
      expect(expiredRecordings([r], d, now)).toEqual([]);
    }
  });
});
