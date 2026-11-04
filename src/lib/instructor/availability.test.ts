import { describe, expect, it } from 'vitest';

import {
  buildSchedule,
  type InstructorSuggestion,
  isIdealSuggestion,
  parseSchedule,
  suggestionLabel,
  windowFieldName,
  windowValue,
} from './availability';

function getter(values: Record<string, string>) {
  return (name: string) => values[name] ?? '';
}

describe('buildSchedule', () => {
  it('جدول فارغ صالح', () => {
    expect(buildSchedule(getter({}))).toEqual({ ok: true, schedule: [] });
  });

  it('نافذتان في يوم واحد وأيام متعددة', () => {
    const r = buildSchedule(
      getter({
        [windowFieldName('from', 6, 0)]: '10:00',
        [windowFieldName('to', 6, 0)]: '12:00',
        [windowFieldName('from', 6, 1)]: '17:00',
        [windowFieldName('to', 6, 1)]: '20:00',
        [windowFieldName('from', 1, 0)]: '16:00',
        [windowFieldName('to', 1, 0)]: '18:00',
      }),
    );
    expect(r).toEqual({
      ok: true,
      schedule: [
        { day: 6, from: '10:00', to: '12:00' },
        { day: 6, from: '17:00', to: '20:00' },
        { day: 1, from: '16:00', to: '18:00' },
      ],
    });
  });

  it('يرفض نافذة ناقصة الطرف', () => {
    const r = buildSchedule(getter({ [windowFieldName('from', 6, 0)]: '10:00' }));
    expect(r.ok).toBe(false);
  });

  it('يرفض نافذة أقصر من الجلسة ويقبل بقدرها تمامًا', () => {
    expect(
      buildSchedule(
        getter({
          [windowFieldName('from', 6, 0)]: '16:00',
          [windowFieldName('to', 6, 0)]: '16:30',
        }),
      ).ok,
    ).toBe(false);
    expect(
      buildSchedule(
        getter({
          [windowFieldName('from', 6, 0)]: '16:00',
          [windowFieldName('to', 6, 0)]: '16:40',
        }),
      ).ok,
    ).toBe(true);
  });

  it('يرفض النهاية قبل البداية والتداخل ووقتًا غير صالح', () => {
    expect(
      buildSchedule(
        getter({
          [windowFieldName('from', 6, 0)]: '19:00',
          [windowFieldName('to', 6, 0)]: '16:00',
        }),
      ).ok,
    ).toBe(false);
    expect(
      buildSchedule(
        getter({
          [windowFieldName('from', 6, 0)]: '16:00',
          [windowFieldName('to', 6, 0)]: '18:00',
          [windowFieldName('from', 6, 1)]: '17:00',
          [windowFieldName('to', 6, 1)]: '19:00',
        }),
      ).ok,
    ).toBe(false);
    expect(
      buildSchedule(
        getter({
          [windowFieldName('from', 6, 0)]: '25:00',
          [windowFieldName('to', 6, 0)]: '26:00',
        }),
      ).ok,
    ).toBe(false);
  });
});

describe('parseSchedule / windowValue', () => {
  it('يتجاهل العناصر الشاذة', () => {
    const s = parseSchedule([
      { day: 6, from: '16:00', to: '18:00' },
      { day: 9, from: '16:00', to: '18:00' },
      { day: 2, from: 'x', to: '18:00' },
      null,
      'نص',
    ]);
    expect(s).toEqual([{ day: 6, from: '16:00', to: '18:00' }]);
    expect(parseSchedule('ليس مصفوفة')).toEqual([]);
  });

  it('windowValue يرتب نوافذ اليوم بالبداية', () => {
    const s = [
      { day: 6, from: '17:00', to: '20:00' },
      { day: 6, from: '10:00', to: '12:00' },
    ];
    expect(windowValue(s, 6, 0, 'from')).toBe('10:00');
    expect(windowValue(s, 6, 1, 'to')).toBe('20:00');
    expect(windowValue(s, 1, 0, 'from')).toBe('');
  });
});

describe('suggestions', () => {
  const base: InstructorSuggestion = {
    instructorId: 'i',
    displayName: 'سارة',
    slotStatus: 'fits',
    hasConflict: false,
    monthLoad: 12,
    loadOk: true,
  };

  it('المثالي: داخل الأوقات وبلا تعارض وضمن السعة', () => {
    expect(isIdealSuggestion(base)).toBe(true);
    expect(isIdealSuggestion({ ...base, hasConflict: true })).toBe(false);
    expect(isIdealSuggestion({ ...base, loadOk: false })).toBe(false);
    expect(isIdealSuggestion({ ...base, slotStatus: 'outside' })).toBe(false);
  });

  it('النص يذكر الحالة والتعارض والسعة', () => {
    expect(suggestionLabel(base)).toBe('سارة — يناسب الموعد · 12 جلسة خلال 30 يومًا');
    const bad = suggestionLabel({
      ...base,
      hasConflict: true,
      loadOk: false,
      slotStatus: 'outside',
    });
    expect(bad).toContain('الموعد خارج أوقاته');
    expect(bad).toContain('يتعارض مع جلسة له');
    expect(bad).toContain('فوق السعة');
  });
});
