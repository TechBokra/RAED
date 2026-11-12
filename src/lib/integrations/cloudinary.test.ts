import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
  CLOUDINARY_FOLDERS,
  type CloudinaryConfig,
  getCloudinaryConfig,
  isOurCloudinaryImage,
  signUpload,
} from './cloudinary';
import { imageUrl, transformedImageUrl } from './cloudinary-url';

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
      .update(
        `allowed_formats=jpg,jpeg,png,webp,avif&folder=raed/content&timestamp=${ts}test-secret`,
      )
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

describe('isOurCloudinaryImage', () => {
  const base = 'https://res.cloudinary.com/demo-cloud/image/upload';
  it('يقبل رفعنا نحن في مجلد مسموح', () => {
    expect(isOurCloudinaryImage(`${base}/v123/raed/site/hero_1.jpg`, 'demo-cloud')).toBe(true);
    expect(isOurCloudinaryImage(`${base}/raed/ads/banner-2`, 'demo-cloud')).toBe(true);
  });
  it('يرفض سحابة أخرى ومجلدًا غير مسموح ومسارًا مشبوهًا ورابطًا خارجيًا', () => {
    expect(isOurCloudinaryImage(`${base}/v1/raed/site/a.jpg`, 'other-cloud')).toBe(false);
    expect(isOurCloudinaryImage(`${base}/v1/raed/receipts/a.jpg`, 'demo-cloud')).toBe(false);
    expect(isOurCloudinaryImage(`${base}/v1/raed/site/../a.jpg`, 'demo-cloud')).toBe(false);
    expect(isOurCloudinaryImage(`${base}/w_9999/raed/site/a.jpg`, 'demo-cloud')).toBe(false);
    expect(isOurCloudinaryImage('https://evil.example/raed/site/a.jpg', 'demo-cloud')).toBe(false);
    expect(isOurCloudinaryImage('javascript:alert(1)', 'demo-cloud')).toBe(false);
  });
});

describe('transformedImageUrl', () => {
  const url = 'https://res.cloudinary.com/demo-cloud/image/upload/v1/raed/site/a.jpg';
  it('قصّ ذكي على نسبة المساحة', () => {
    expect(transformedImageUrl(url, { width: 800, ratio: '4:3', fit: 'fill' })).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto:good,dpr_auto,ar_4:3,c_fill,g_auto,w_800/v1/raed/site/a.jpg',
    );
  });
  it('الشعار يُصغَّر كاملًا دون قص', () => {
    expect(transformedImageUrl(url, { width: 240, fit: 'contain' })).toContain('c_limit,w_240');
    expect(transformedImageUrl(url, { width: 240, fit: 'contain', trim: true })).toContain(
      '/upload/e_trim:10/f_auto,',
    );
  });
  it('لا يعبث برابط غير سحابي ولا بنسبة مشبوهة', () => {
    expect(transformedImageUrl('https://x.test/a.jpg', { width: 100, fit: 'fill' })).toBe(
      'https://x.test/a.jpg',
    );
    expect(
      transformedImageUrl(url, { width: 800, ratio: '4:3,e_blur', fit: 'fill' }),
    ).not.toContain('blur');
  });
});
