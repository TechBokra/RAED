import { describe, expect, it } from 'vitest';

import { resolveSiteUrl } from './public-site-url';

describe('resolveSiteUrl', () => {
  it('يقصّ المسافات والشرطة الأخيرة', () => {
    expect(resolveSiteUrl('  https://raed.example/ ')).toBe('https://raed.example');
    expect(resolveSiteUrl('https://raed.example///')).toBe('https://raed.example');
  });

  it('يرفض الغائب والفاسد: لا نبني روابط من قيمة غير صالحة', () => {
    expect(resolveSiteUrl(undefined)).toBeNull();
    expect(resolveSiteUrl('')).toBeNull();
    expect(resolveSiteUrl('raed.example')).toBeNull();
    expect(resolveSiteUrl('httpfoo')).toBeNull();
    expect(resolveSiteUrl('javascript:alert(1)')).toBeNull();
  });
});
