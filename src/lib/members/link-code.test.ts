import { describe, expect, it } from 'vitest';

import { formatLinkCode, linkCodeSchema, normalizeLinkCode } from './link-code';

describe('normalizeLinkCode', () => {
  it('يحذف الشرطة والمسافات ويحوّل للأحرف الكبيرة', () => {
    expect(normalizeLinkCode(' abcd-ef23 ')).toBe('ABCDEF23');
  });
});

describe('linkCodeSchema', () => {
  it('يقبل كودًا صحيحًا بأي كتابة', () => {
    expect(linkCodeSchema.safeParse({ code: 'abcd-ef23' }).success).toBe(true);
  });
  it('يرفض الطول الخاطئ والرموز الملتبسة 0 و1', () => {
    expect(linkCodeSchema.safeParse({ code: 'ABC' }).success).toBe(false);
    expect(linkCodeSchema.safeParse({ code: 'ABCDEF01' }).success).toBe(false);
  });
});

describe('formatLinkCode', () => {
  it('يضع شرطة في المنتصف', () => {
    expect(formatLinkCode('ABCDEF23')).toBe('ABCD-EF23');
  });
});
