import { describe, expect, it } from 'vitest';

import {
  attributionFromParams,
  attributionMetadata,
  cleanTag,
  decodeAttribution,
  encodeAttribution,
} from './attribution';

const params = (o: Record<string, string>) => (k: string) => o[k] ?? null;

describe('cleanTag', () => {
  it('يطابق تنقية القاعدة', () => {
    expect(cleanTag('  Facebook ')).toBe('facebook');
    expect(cleanTag('Spring Sale!<x>')).toBe('springsalex');
    expect(cleanTag('   ')).toBeNull();
    expect(cleanTag(null)).toBeNull();
    expect(cleanTag('a'.repeat(100))).toHaveLength(64);
  });
});

describe('attributionFromParams', () => {
  it('يلتقط UTM وكود الدعوة منقّين', () => {
    expect(
      attributionFromParams(
        params({
          utm_source: 'Facebook',
          utm_medium: 'CPC',
          utm_campaign: 'Spring_1',
          ref: 'raed-abc234',
        }),
      ),
    ).toEqual({
      source: 'facebook',
      medium: 'cpc',
      campaign: 'spring_1',
      referralCode: 'RAED-ABC234',
    });
  });

  it('كود بصيغة خاطئة أو بحروف ملتبسة يُهمَل', () => {
    expect(attributionFromParams(params({ ref: 'RAED-0O1I11' }))).toBeNull();
    expect(attributionFromParams(params({ ref: 'hello' }))).toBeNull();
  });

  it('لا شيء = null (لا كوكي بلا داعٍ)', () => {
    expect(attributionFromParams(params({}))).toBeNull();
    expect(attributionFromParams(params({ utm_source: '!!!' }))).toBeNull();
  });
});

describe('الكوكي', () => {
  it('الترميز ثم الفك يعيد الشيء نفسه', () => {
    const a = { source: 'x', medium: null, campaign: 'c', referralCode: 'RAED-ABC234' };
    expect(decodeAttribution(encodeAttribution(a))).toEqual(a);
  });

  it('محتوى فاسد أو معدَّل يدويًا = null أو منقّى', () => {
    expect(decodeAttribution(undefined)).toBeNull();
    expect(decodeAttribution('not json')).toBeNull();
    expect(decodeAttribution('{"a":1}')).toBeNull();
    expect(decodeAttribution('["a","b"]')).toBeNull();
    expect(decodeAttribution('[1,2,3,4]')).toBeNull();
    expect(decodeAttribution('["<script>",null,null,null]')).toEqual({
      source: 'script',
      medium: null,
      campaign: null,
      referralCode: null,
    });
  });
});

describe('attributionMetadata', () => {
  const a = { source: 's', medium: 'm', campaign: 'c', referralCode: 'RAED-ABC234' };

  it('المفتاحان مغلقان: لا يمرّ شيء', () => {
    expect(attributionMetadata(a, { tracking: false, invite: false })).toEqual({});
  });

  it('كل جزء بمفتاحه', () => {
    expect(attributionMetadata(a, { tracking: true, invite: false })).toEqual({
      attr_source: 's',
      attr_medium: 'm',
      attr_campaign: 'c',
    });
    expect(attributionMetadata(a, { tracking: false, invite: true })).toEqual({
      attr_ref: 'RAED-ABC234',
    });
  });

  it('بلا مصدر: فارغ', () => {
    expect(attributionMetadata(null, { tracking: true, invite: true })).toEqual({});
  });
});
