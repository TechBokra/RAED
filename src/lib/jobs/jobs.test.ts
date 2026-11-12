import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const rpc = vi.fn();
const insert = vi.fn();
const maybeSingle = vi.fn();
let admin: unknown = null;

vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabase: () => admin }));
vi.mock('@/lib/log', () => ({ log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

const listRecordings = vi.fn();
const deleteRecording = vi.fn();
vi.mock('@/lib/integrations/daily-client', () => ({
  listRecordings: (...a: unknown[]) => listRecordings(...a),
  deleteRecording: (...a: unknown[]) => deleteRecording(...a),
}));

import { assignDailyChallenges } from './assign-challenges';
import { generateWeeklyReports } from './generate-weekly-reports';
import { processInstallments } from './process-installments';
import { purgeRecordings } from './purge-recordings';
import { sendSessionReminders } from './send-session-reminders';

const fakeAdmin = () => ({
  rpc,
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle }) }),
    insert,
  }),
});

beforeEach(() => {
  vi.clearAllMocks();
  admin = fakeAdmin();
  insert.mockResolvedValue({ error: null });
  maybeSingle.mockResolvedValue({
    data: { value: { enabled: true, retentionDays: 7 } },
    error: null,
  });
  vi.stubEnv('DAILY_API_KEY', 'k'.repeat(32));
});

describe('مهام الـRPC اليومية', () => {
  const cases = [
    [
      'assignDailyChallenges',
      assignDailyChallenges,
      'assign_daily_challenges',
      7,
      { ok: true, assigned: 7 },
    ],
    [
      'sendSessionReminders',
      sendSessionReminders,
      'send_session_reminders',
      3,
      { ok: true, reminded: 3 },
    ],
  ] as const;

  it.each(cases)('%s: يمرّر الناتج الرقمي', async (_n, fn, rpcName, value, expected) => {
    rpc.mockResolvedValue({ data: value, error: null });
    expect(await fn()).toEqual(expected);
    expect(rpc).toHaveBeenCalledWith(rpcName);
  });

  it.each(cases)('%s: ناتج غير رقمي = صفر، لا انهيار', async (_n, fn) => {
    rpc.mockResolvedValue({ data: null, error: null });
    const r = await fn();
    expect(r.ok).toBe(true);
  });

  it.each(cases)('%s: خطأ القاعدة = failed، وغياب الإعداد = not_configured', async (_n, fn) => {
    rpc.mockResolvedValue({ data: null, error: { code: '42501' } });
    expect(await fn()).toEqual({ ok: false, reason: 'failed' });
    admin = null;
    expect(await fn()).toEqual({ ok: false, reason: 'not_configured' });
  });

  it('processInstallments: يطبّع الحقول الناقصة إلى صفر', async () => {
    rpc.mockResolvedValue({ data: { reminded: 2 }, error: null });
    expect(await processInstallments()).toEqual({ ok: true, reminded: 2, late: 0, paused: 0 });
    rpc.mockResolvedValue({ data: null, error: null });
    expect(await processInstallments()).toEqual({ ok: true, reminded: 0, late: 0, paused: 0 });
    rpc.mockResolvedValue({ data: null, error: { code: 'x' } });
    expect(await processInstallments()).toEqual({ ok: false, reason: 'failed' });
  });

  it('generateWeeklyReports: الأسبوع المحدد يُمرَّر كما هو', async () => {
    rpc.mockResolvedValue({ data: 4, error: null });
    expect(await generateWeeklyReports('2026-11-01')).toEqual({
      ok: true,
      week: '2026-11-01',
      generated: 4,
    });
    expect(rpc).toHaveBeenCalledWith('generate_weekly_reports', { p_week: '2026-11-01' });
  });

  it('generateWeeklyReports: دون أسبوع يحسب الأسبوع الماضي (بداية أسبوع صالحة)', async () => {
    rpc.mockResolvedValue({ data: 0, error: null });
    const r = await generateWeeklyReports();
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.week).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('purgeRecordings (حذف لا رجعة فيه)', () => {
  const ROOM = (n: number) => `raed-${String(n).padStart(8, '0')}-0000-0000-0000-000000000000`;
  const old = (n: number, over: Record<string, unknown> = {}) => ({
    id: `rec${n}`,
    roomName: ROOM(n),
    startedAt: '2020-01-01T00:00:00Z',
    durationSeconds: 60,
    status: 'finished',
    ...over,
  });

  it('لا يعمل دون إعداد القاعدة أو دون مفتاح Daily، ولا يلمس شيئًا', async () => {
    admin = null;
    expect(await purgeRecordings()).toEqual({ ok: false, reason: 'not_configured' });
    admin = fakeAdmin();
    vi.stubEnv('DAILY_API_KEY', 'قصير');
    expect(await purgeRecordings()).toEqual({ ok: false, reason: 'no_daily' });
    expect(listRecordings).not.toHaveBeenCalled();
    expect(deleteRecording).not.toHaveBeenCalled();
  });

  it('فشل قراءة الإعداد أو القائمة = لا حذف', async () => {
    maybeSingle.mockResolvedValue({ data: null, error: { code: 'x' } });
    expect(await purgeRecordings()).toEqual({ ok: false, reason: 'failed' });
    maybeSingle.mockResolvedValue({
      data: { value: { enabled: true, retentionDays: 7 } },
      error: null,
    });
    listRecordings.mockResolvedValue(null);
    expect(await purgeRecordings()).toEqual({ ok: false, reason: 'failed' });
    expect(deleteRecording).not.toHaveBeenCalled();
  });

  it('يحذف المنتهي فقط ويدوّن كل حذف في التدقيق بغرفته', async () => {
    listRecordings.mockResolvedValue([
      old(1),
      old(2, { startedAt: new Date().toISOString() }), // لم تنتهِ مدته
      old(3, { status: 'in-progress' }), // ما زال يُسجَّل
      old(4, { roomName: 'other-project-room' }), // خارج غرف رائد
    ]);
    deleteRecording.mockResolvedValue(true);
    const r = await purgeRecordings();
    expect(r).toEqual({ ok: true, scanned: 4, deleted: 1, failed: 0, retentionDays: 7 });
    expect(deleteRecording).toHaveBeenCalledTimes(1);
    expect(deleteRecording).toHaveBeenCalledWith('rec1');
    const rows = insert.mock.calls[0]?.[0] as Array<Record<string, unknown>>;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      action: 'recording_deleted_auto',
      entity: 'sessions',
      details: { recording: 'rec1', room: ROOM(1), retentionDays: 7 },
    });
  });

  it('الحذف اليدوي يُنسب لصاحبه بفعل مختلف', async () => {
    listRecordings.mockResolvedValue([old(1)]);
    deleteRecording.mockResolvedValue(true);
    await purgeRecordings('11111111-1111-1111-1111-111111111111');
    const rows = insert.mock.calls[0]?.[0] as Array<Record<string, unknown>>;
    expect(rows[0]).toMatchObject({
      actor_id: '11111111-1111-1111-1111-111111111111',
      action: 'recording_deleted_manual_purge',
    });
  });

  it('سقف 50 في التشغيل الواحد، والفاشل يُحصى ولا يُدوَّن', async () => {
    listRecordings.mockResolvedValue(Array.from({ length: 80 }, (_, i) => old(i + 1)));
    deleteRecording.mockImplementation(async (id: string) => id !== 'rec2');
    const r = await purgeRecordings();
    expect(deleteRecording).toHaveBeenCalledTimes(50);
    expect(r).toMatchObject({ ok: true, scanned: 80, deleted: 49, failed: 1 });
    expect((insert.mock.calls[0]?.[0] as unknown[]).length).toBe(49);
  });

  it('إعداد تالف يرجع للمدة الافتراضية ولا يحذف الحديث', async () => {
    maybeSingle.mockResolvedValue({ data: { value: 'تالف' }, error: null });
    listRecordings.mockResolvedValue([old(1, { startedAt: new Date().toISOString() })]);
    const r = await purgeRecordings();
    expect(r).toMatchObject({ ok: true, deleted: 0, retentionDays: 7 });
    expect(insert).not.toHaveBeenCalled();
  });
});
