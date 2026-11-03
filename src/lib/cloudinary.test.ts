import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  CLOUDINARY_FOLDERS,
  type CloudinaryConfig,
  getCloudinaryConfig,
  imageUrl,
  signUpload,
} from './cloudinary';

const cfg: CloudinaryConfig = {
  cloudName: 'demo-cloud',
  apiKey: '123456789012',
  apiSecret: 'test-secret',
};

describe('getCloudinaryConfig', () => {
  it('يرجع null إن نقص أي متغير', () => {
    expect(getCloudinaryConfig({})).toBeNull();
    expect(
      getCloudinaryConfig({
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
        CLOUDINARY_API_KEY: '123456789012',
      }),
    ).toBeNull();
  });
  it('يرفض قيمًا بصيغة غير صالحة', () => {
    expect(
      getCloudinaryConfig({
        CLOUDINARY_CLOUD_NAME: 'a b',
        CLOUDINARY_API_KEY: '123456789012',
        CLOUDINARY_API_SECRET: 's',
      }),
    ).toBeNull();
    expect(
      getCloudinaryConfig({
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
        CLOUDINARY_API_KEY: 'abc',
        CLOUDINARY_API_SECRET: 's',
      }),
    ).toBeNull();
  });
  it('يقبل قيمًا صحيحة', () => {
    expect(
      getCloudinaryConfig({
        CLOUDINARY_CLOUD_NAME: 'demo-cloud',
        CLOUDINARY_API_KEY: '123456789012',
        CLOUDINARY_API_SECRET: 's',
      }),
    ).toEqual({ cloudName: 'demo-cloud', apiKey: '123456789012', apiSecret: 's' });
  });
});

describe('signUpload', () => {
  it('يطابق صيغة توقيع Cloudinary (sha1 لـ folder&timestamp + السر)', () => {
    const now = new Date('2026-11-03T10:00:00Z');
    const ts = Math.floor(now.getTime() / 1000);
    const out = signUpload('raed/content', cfg, now);
    const expected = createHash('sha1')
      .update(`folder=raed/content&timestamp=${ts}test-secret`)
      .digest('hex');
    expect(out.signature).toBe(expected);
    expect(out.timestamp).toBe(ts);
    expect(out.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
  });
  it('لا يكشف السر في الناتج', () => {
    expect(JSON.stringify(signUpload('raed/site', cfg))).not.toContain('test-secret');
  });
  it('يرفض مجلدًا خارج القائمة البيضاء (مثل الإيصالات)', () => {
    expect(() => signUpload('raed/receipts' as never, cfg)).toThrow();
  });
  it('القائمة البيضاء لا تضم إيصالات ولا أطفالًا', () => {
    expect(CLOUDINARY_FOLDERS.join(',')).not.toMatch(/receipt|child|student/);
  });
});

describe('imageUrl', () => {
  it('يبني رابطًا محسَّنًا', () => {
    expect(imageUrl('demo-cloud', 'raed/site/hero', 800)).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,w_800/raed/site/hero',
    );
  });
  it('يرفض معرّفًا مشبوهًا أو عرضًا غير معقول', () => {
    expect(imageUrl('demo-cloud', '../secret', 800)).toBeNull();
    expect(imageUrl('demo-cloud', 'a b', 800)).toBeNull();
    expect(imageUrl('demo-cloud', 'raed/site/hero', 99999)).toBeNull();
  });
});
