import { describe, expect, it } from 'vitest';

import { buildRoomRequest, buildTokenRequest, joinWindow, roomNameFor } from './daily';

const start = '2026-11-10T15:00:00Z';
const at = (iso: string) => new Date(iso);

describe('joinWindow', () => {
  it('مبكرة قبل 10 دقائق', () => {
    const w = joinWindow(start, at('2026-11-10T14:49:00Z'));
    expect(w.state).toBe('too_early');
    if (w.state === 'too_early') expect(w.opensAt.toISOString()).toBe('2026-11-10T14:50:00.000Z');
  });
  it('تفتح قبل 10 دقائق من الموعد', () => {
    expect(joinWindow(start, at('2026-11-10T14:50:00Z')).state).toBe('open');
    expect(joinWindow(start, at('2026-11-10T15:30:00Z')).state).toBe('open');
  });
  it('تُغلق بعد 20 دقيقة من نهاية الجلسة (60 دقيقة من البداية)', () => {
    expect(joinWindow(start, at('2026-11-10T16:00:00Z')).state).toBe('open');
    expect(joinWindow(start, at('2026-11-10T16:00:01Z')).state).toBe('closed');
  });
  it('موعد غير صالح = مغلقة', () => {
    expect(joinWindow('nope').state).toBe('closed');
  });
});

describe('طلبات Daily', () => {
  it('الغرفة خاصة ومحدودة وبلا أي خاصية تسجيل', () => {
    const r = buildRoomRequest('abc', start);
    expect(r.privacy).toBe('private');
    expect(r.name).toBe(roomNameFor('abc'));
    expect(r.properties.max_participants).toBe(3);
    expect(JSON.stringify(r)).not.toMatch(/record/i);
    expect(r.properties.exp).toBe(Math.floor(at('2026-11-10T16:00:00Z').getTime() / 1000));
  });
  it('التذكرة باسم الشخص وللغرفة نفسها، والمالك المدرب فقط', () => {
    const t = buildTokenRequest({
      sessionId: 'abc',
      userName: 'يوسف',
      isOwner: false,
      expiresAt: at('2026-11-10T16:00:00Z'),
    });
    expect(t.properties.room_name).toBe('raed-abc');
    expect(t.properties.is_owner).toBe(false);
    expect(JSON.stringify(t)).not.toMatch(/record/i);
  });
});
