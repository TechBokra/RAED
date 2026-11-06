import { afterEach, describe, expect, it, vi } from 'vitest';

import { log } from './log';

afterEach(() => vi.restoreAllMocks());

describe('log', () => {
  it('يكتب سطر JSON واحدًا بمستوى ورسالة ووقت وسياق', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.error('addChild failed', { code: '23505' });
    expect(spy).toHaveBeenCalledTimes(1);
    const entry = JSON.parse(String(spy.mock.calls[0]?.[0])) as Record<string, unknown>;
    expect(entry).toMatchObject({ level: 'error', msg: 'addChild failed', ctx: { code: '23505' } });
    expect(Number.isNaN(Date.parse(String(entry.time)))).toBe(false);
  });

  it('التحذير يذهب إلى console.warn', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.warn('slow query');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(error).not.toHaveBeenCalled();
  });

  it('يحجب المفاتيح التي تشبه بيانات شخصية أو أسرارًا', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.error('x', {
      code: '42501',
      email: 'a@b.com',
      accessToken: 't',
      childName: 'س',
      status: 500,
    });
    const line = String(spy.mock.calls[0]?.[0]);
    expect(line).not.toContain('a@b.com');
    expect(line).not.toContain('"t"');
    expect(line).not.toContain('س');
    expect(JSON.parse(line).ctx).toMatchObject({ code: '42501', status: 500 });
  });

  it('يسجّل اسم الخطأ ورسالته بدل {} الفارغة، ولا يحجب مفتاح التخزين المؤقت', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.error('cache failed', { key: 'site/images', error: new TypeError('boom') });
    const ctx = JSON.parse(String(spy.mock.calls[0]?.[0])).ctx;
    expect(ctx.key).toBe('site/images');
    expect(ctx.error).toEqual({ name: 'TypeError', message: 'boom' });
  });

  it('بلا سياق: لا مفتاح ctx', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    log.error('plain');
    expect(JSON.parse(String(spy.mock.calls[0]?.[0]))).not.toHaveProperty('ctx');
  });
});
