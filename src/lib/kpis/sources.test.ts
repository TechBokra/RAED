import { describe, expect, it } from 'vitest';

import { parseSignupSources, sourceLabel, trackedShare } from './sources';

const valid = {
  days: 30,
  signups: 10,
  tracked: 4,
  referred: 1,
  rows: [{ source: 'facebook', medium: 'cpc', campaign: '', signups: 3, paid: 1 }],
};

describe('parseSignupSources', () => {
  it('يقبل الشكل الصحيح ويرفض غيره', () => {
    expect(parseSignupSources(valid)).toEqual(valid);
    expect(parseSignupSources({ ...valid, rows: 'x' })).toBeNull();
    expect(parseSignupSources(null)).toBeNull();
  });
});

describe('sourceLabel', () => {
  it('يحذف ما غاب', () => {
    expect(sourceLabel({ source: 'facebook', medium: 'cpc', campaign: '' })).toBe('facebook / cpc');
    expect(sourceLabel({ source: '', medium: '', campaign: '' })).toBe('بلا وسوم (دعوة صديق فقط)');
  });
});

describe('trackedShare', () => {
  it('نسبة صحيحة، وnull بلا تسجيلات', () => {
    expect(trackedShare(valid)).toBe(40);
    expect(trackedShare({ ...valid, signups: 0, tracked: 0 })).toBeNull();
  });
});
