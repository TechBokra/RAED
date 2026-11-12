import { describe, expect, it } from 'vitest';

import { isCelebrating, todaySubtitle } from './student-today';

describe('todaySubtitle (مسار الأسبوع)', () => {
  it('تحقق الهدف: تهنئة', () => {
    const s = { mode: 'weekly', weekDone: 4, goal: 4, hasActivityToday: true } as const;
    expect(todaySubtitle(s)).toBe('حققت هدف هذا الأسبوع. أحسنت!');
    expect(isCelebrating(s)).toBe(true);
  });

  it('لم يتحقق الهدف: يقول الحقيقة عن نشاط اليوم', () => {
    const withActivity = { mode: 'weekly', weekDone: 1, goal: 4, hasActivityToday: true } as const;
    const without = { mode: 'weekly', weekDone: 1, goal: 4, hasActivityToday: false } as const;
    expect(todaySubtitle(withActivity)).toBe('هذا نشاطك لليوم.');
    expect(todaySubtitle(without)).toBe('لا نشاط جديد اليوم.');
    expect(isCelebrating(withActivity)).toBe(false);
  });

  it('هدف صفر لا يُعدّ «تحقق» (لا احتفال بلا شيء)', () => {
    const s = { mode: 'weekly', weekDone: 0, goal: 0, hasActivityToday: false } as const;
    expect(todaySubtitle(s)).toBe('لا نشاط جديد اليوم.');
    expect(isCelebrating(s)).toBe(false);
  });
});

describe('todaySubtitle (التحدي اليومي)', () => {
  it('ينتظر / مُجاب / لا يوجد', () => {
    expect(todaySubtitle({ mode: 'daily', challenge: 'pending' })).toBe('تحدي اليوم ينتظرك.');
    expect(todaySubtitle({ mode: 'daily', challenge: 'answered' })).toBe(
      'أتممت تحدي اليوم. أحسنت!',
    );
    expect(todaySubtitle({ mode: 'daily', challenge: 'none' })).toBe('لا تحدي اليوم بعد.');
  });

  it('الاحتفال للمُجاب فقط', () => {
    expect(isCelebrating({ mode: 'daily', challenge: 'answered' })).toBe(true);
    expect(isCelebrating({ mode: 'daily', challenge: 'pending' })).toBe(false);
    expect(isCelebrating({ mode: 'daily', challenge: 'none' })).toBe(false);
  });
});
