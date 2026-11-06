import 'server-only';

import { buildRoomRequest, buildTokenRequest } from '@/lib/daily';
import { log } from '@/lib/log';

const API = 'https://api.daily.co/v1';

function apiKey(): string | null {
  const k = process.env.DAILY_API_KEY?.trim();
  return k && k.length >= 20 ? k : null;
}

async function dailyFetch(path: string, init: RequestInit): Promise<Response | null> {
  const key = apiKey();
  if (!key) return null;
  return fetch(`${API}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${key}`,
      ...init.headers,
    },
    cache: 'no-store',
  });
}

export type RoomInfo = { name: string; url: string };

/** يرجع الغرفة (ينشئها إن لم توجد). null عند عدم ضبط المفتاح أو الفشل. */
export async function ensureRoom(
  sessionId: string,
  scheduledAtIso: string,
): Promise<RoomInfo | null> {
  const req = buildRoomRequest(sessionId, scheduledAtIso);
  const created = await dailyFetch('/rooms', { method: 'POST', body: JSON.stringify(req) });
  if (!created) return null;
  if (created.ok) {
    const j = (await created.json()) as { name?: string; url?: string };
    return j.name && j.url ? { name: j.name, url: j.url } : null;
  }
  // موجودة مسبقًا: نقرأها.
  const existing = await dailyFetch(`/rooms/${encodeURIComponent(req.name)}`, { method: 'GET' });
  if (!existing?.ok) {
    log.error('daily ensureRoom failed', { status: created.status });
    return null;
  }
  const j = (await existing.json()) as { name?: string; url?: string };
  return j.name && j.url ? { name: j.name, url: j.url } : null;
}

export async function createMeetingToken(
  params: Parameters<typeof buildTokenRequest>[0],
): Promise<string | null> {
  const res = await dailyFetch('/meeting-tokens', {
    method: 'POST',
    body: JSON.stringify(buildTokenRequest(params)),
  });
  if (!res?.ok) {
    log.error('daily createMeetingToken failed', { status: res?.status });
    return null;
  }
  const j = (await res.json()) as { token?: string };
  return j.token ?? null;
}
