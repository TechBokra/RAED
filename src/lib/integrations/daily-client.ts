import 'server-only';

import { buildRoomRequest, buildTokenRequest } from '@/lib/integrations/daily';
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

export type RoomInfo = {
  name: string;
  url: string;
  /** هل الغرفة مهيّأة للتسجيل فعلًا؟ تُقرأ من Daily نفسه لا من الإعداد (الخاصية تُكتب عند الإنشاء ولا تتغير). */
  recording: boolean;
};

type RawRoom = {
  name?: string;
  url?: string;
  config?: { enable_recording?: string };
  properties?: { enable_recording?: string };
};

function toRoomInfo(j: RawRoom): RoomInfo | null {
  if (!j.name || !j.url) return null;
  const rec = (j.config ?? j.properties)?.enable_recording;
  return { name: j.name, url: j.url, recording: rec === 'cloud' };
}

/**
 * يرجع الغرفة (ينشئها إن لم توجد). null عند عدم ضبط المفتاح أو الفشل.
 * `recording` يهيّئ الغرفة للتسجيل عند إنشائها فقط؛ والحقل المُرجَع يبيّن حالتها الحقيقية.
 */
export async function ensureRoom(
  sessionId: string,
  scheduledAtIso: string,
  recording = false,
): Promise<RoomInfo | null> {
  const req = buildRoomRequest(sessionId, scheduledAtIso, recording);
  const created = await dailyFetch('/rooms', { method: 'POST', body: JSON.stringify(req) });
  if (!created) return null;
  if (created.ok) {
    const info = toRoomInfo((await created.json()) as RawRoom);
    // رد الإنشاء قد لا يحمل الخاصية؛ نصدّق ما طلبناه لأن الإنشاء نجح.
    return info ? { ...info, recording: info.recording || recording } : null;
  }
  // موجودة مسبقًا: نقرأها.
  const existing = await dailyFetch(`/rooms/${encodeURIComponent(req.name)}`, { method: 'GET' });
  if (!existing?.ok) {
    log.error('daily ensureRoom failed', { status: created.status });
    return null;
  }
  return toRoomInfo((await existing.json()) as RawRoom);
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

// ── التسجيلات (الخادم فقط) ────────────────────────────────────

type RawRecording = {
  id?: string;
  room_name?: string;
  start_ts?: number;
  duration?: number;
  status?: string;
};

export type DailyRecordingRow = {
  id: string;
  roomName: string;
  startedAt: string;
  durationSeconds: number;
  status: string;
};

/**
 * تسجيلات الحساب من الأحدث للأقدم، حتى سقف. نقرأ بصفحات من 100.
 * ما لا يُقرأ لا يُحذف فيبقى مخزَّنًا بلا علم أحد، لذلك سقف المهمة اليومية أعلى من سقف الشاشة.
 */
export async function listRecordings(max = 200): Promise<DailyRecordingRow[] | null> {
  const out: DailyRecordingRow[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page++) {
    const q = new URLSearchParams({ limit: '100' });
    if (cursor) q.set('starting_after', cursor);
    const res = await dailyFetch(`/recordings?${q}`, { method: 'GET' });
    if (!res?.ok) {
      log.error('daily listRecordings failed', { status: res?.status });
      return null;
    }
    const j = (await res.json()) as { data?: RawRecording[] };
    const rows = j.data ?? [];
    if (rows.length === 0) break;
    for (const r of rows) {
      if (!r.id) continue;
      out.push({
        id: r.id,
        roomName: r.room_name ?? '',
        startedAt: r.start_ts ? new Date(r.start_ts * 1000).toISOString() : '',
        durationSeconds: Number(r.duration ?? 0),
        status: r.status ?? '',
      });
    }
    if (out.length >= max || rows.length < 100) break;
    cursor = rows[rows.length - 1]?.id;
    if (!cursor) break;
  }
  return out.slice(0, max);
}

/** رابط مشاهدة مؤقت (ساعة). لا رابط دائم: التسجيلات فيها أطفال والرابط الدائم يُنسخ ويبقى حيًّا بعد نسيانه. */
export async function getRecordingLink(recordingId: string): Promise<string | null> {
  const res = await dailyFetch(
    `/recordings/${encodeURIComponent(recordingId)}/access-link?valid_for_secs=3600`,
    { method: 'GET' },
  );
  if (!res?.ok) {
    log.error('daily getRecordingLink failed', { status: res?.status });
    return null;
  }
  const j = (await res.json()) as { download_link?: string };
  return j.download_link ?? null;
}

/** حذف تسجيل عند Daily. لا رجعة فيه؛ الحراس في المستدعي. */
export async function deleteRecording(recordingId: string): Promise<boolean> {
  const res = await dailyFetch(`/recordings/${encodeURIComponent(recordingId)}`, {
    method: 'DELETE',
  });
  if (!res?.ok) {
    log.error('daily deleteRecording failed', { status: res?.status });
    return false;
  }
  return true;
}
