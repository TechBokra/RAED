import { createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { isHandledEvent, parseXpayEvent } from './xpay-event';
import { parseSignatureHeader, verifyXpaySignature } from './xpay-signature';

const SECRET = 'whsec_test_secret';
const NOW = 1_800_000_000;

function sign(body: string, t = NOW, secret = SECRET): string {
  return `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
}

describe('verifyXpaySignature', () => {
  const body = '{"id":"evt_1","type":"checkout.session.completed"}';

  it('يقبل توقيعًا صحيحًا', () => {
    expect(verifyXpaySignature(body, sign(body), SECRET, NOW)).toEqual({ ok: true });
  });

  it('يرفض جسمًا معدَّلًا حرفًا واحدًا', () => {
    expect(verifyXpaySignature(`${body} `, sign(body), SECRET, NOW)).toEqual({
      ok: false,
      reason: 'bad_signature',
    });
  });

  it('يرفض مفتاحًا خاطئًا', () => {
    expect(verifyXpaySignature(body, sign(body, NOW, 'whsec_other'), SECRET, NOW).ok).toBe(false);
  });

  it('يرفض توقيعًا قديمًا أو من المستقبل (نافذة 300 ثانية)', () => {
    expect(verifyXpaySignature(body, sign(body, NOW - 301), SECRET, NOW)).toEqual({
      ok: false,
      reason: 'stale_timestamp',
    });
    expect(verifyXpaySignature(body, sign(body, NOW + 301), SECRET, NOW).ok).toBe(false);
    expect(verifyXpaySignature(body, sign(body, NOW - 299), SECRET, NOW).ok).toBe(true);
  });

  it('يرفض غياب الترويسة أو المفتاح أو تشوّه الترويسة', () => {
    expect(verifyXpaySignature(body, null, SECRET, NOW)).toEqual({
      ok: false,
      reason: 'missing_header',
    });
    expect(verifyXpaySignature(body, sign(body), '', NOW)).toEqual({
      ok: false,
      reason: 'missing_secret',
    });
    expect(verifyXpaySignature(body, 'garbage', SECRET, NOW)).toEqual({
      ok: false,
      reason: 'malformed_header',
    });
  });

  it('يثبت على أول v1 فلا يمرّر توقيعًا صحيحًا ثانيًا خلف خاطئ', () => {
    const good = sign(body).split(',')[1] ?? '';
    const header = `t=${NOW},v1=${'0'.repeat(64)},${good}`;
    expect(verifyXpaySignature(body, header, SECRET, NOW).ok).toBe(false);
  });

  it('طول hex مختلف لا يرمي خطأً', () => {
    expect(verifyXpaySignature(body, `t=${NOW},v1=abc`, SECRET, NOW).ok).toBe(false);
  });
});

describe('parseSignatureHeader', () => {
  it('يتجاهل الأجزاء الزائدة', () => {
    expect(parseSignatureHeader('t=10,v0=zz,v1=ab12')).toEqual({
      timestamp: 10,
      signature: 'ab12',
    });
    expect(parseSignatureHeader('v1=ab12')).toBeNull();
  });
});

describe('parseXpayEvent', () => {
  const id = '123e4567-e89b-42d3-a456-426614174000';

  it('يقرأ الحدث المعتاد', () => {
    const e = parseXpayEvent({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_abc',
          amountTotal: 172800,
          metadata: { orderId: id, kind: 'installment' },
        },
      },
    });
    expect(e).toEqual({
      id: 'evt_1',
      type: 'checkout.session.completed',
      installmentId: id,
      sessionId: 'cs_abc',
      amountMinor: 172800,
    });
  });

  it('معرّف غير UUID يصير null، والمبلغ النصي يُقبل، والمبلغ السالب أو الكسري يُهمل', () => {
    expect(
      parseXpayEvent({
        id: 'e',
        type: 't',
        data: { object: { metadata: { orderId: "1'; drop" } } },
      })?.installmentId,
    ).toBeNull();
    expect(parseXpayEvent({ id: 'e', type: 't', amount: '500' })?.amountMinor).toBe(500);
    expect(parseXpayEvent({ id: 'e', type: 't', amount: -5 })?.amountMinor).toBeNull();
    expect(parseXpayEvent({ id: 'e', type: 't', amount: 5.5 })?.amountMinor).toBeNull();
  });

  it('جسم غير مفهوم يرجع null', () => {
    expect(parseXpayEvent(null)).toBeNull();
    expect(parseXpayEvent([])).toBeNull();
    expect(parseXpayEvent({ type: 'x' })).toBeNull();
  });

  it('الأحداث المعالجة: اكتمال الجلسة فقط', () => {
    expect(isHandledEvent('checkout.session.completed')).toBe(true);
    expect(isHandledEvent('checkout.session.expired')).toBe(false);
    expect(isHandledEvent('payment_intent.payment_failed')).toBe(false);
  });
});
