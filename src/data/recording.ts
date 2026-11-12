import 'server-only';

import { listRecordings } from '@/lib/integrations/daily-client';
import { log } from '@/lib/log';
import {
  parseRecordingConfig,
  RECORDING_KEY,
  type RecordingConfig,
  type RecordingRow,
  sessionIdFromRoom,
} from '@/lib/recording/policy';
import { createAdminSupabase } from '@/lib/supabase/admin';
import { createServerSupabase } from '@/lib/supabase/server';

/** سياسة التسجيل الحالية (الإعداد عام القراءة). عند تعذّر القراءة: مغلق. */
export async function getRecordingConfig(): Promise<RecordingConfig> {
  const supabase = await createServerSupabase();
  if (!supabase) return parseRecordingConfig(null);
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', RECORDING_KEY)
    .maybeSingle();
  if (error) {
    log.error('getRecordingConfig failed', { code: error.code });
    return parseRecordingConfig(null);
  }
  return parseRecordingConfig(data?.value);
}

export type SessionRecordingState = { config: RecordingConfig; recorded: boolean };

/**
 * هل ستُسجَّل هذه الجلسة؟ الإعداد مفتوح **و** وافق ولي أمر الاشتراك.
 * يقرأ بمفتاح الخدمة لأن الطفل والمدرب قد لا يقرآن الاشتراك؛ لذا لا يُستدعى إلا بعد التحقق أن المستخدم
 * طرف في الجلسة (`getSessionJoinView`).
 */
export async function getSessionRecordingState(sessionId: string): Promise<SessionRecordingState> {
  const closed = { config: parseRecordingConfig(null), recorded: false };
  const admin = createAdminSupabase();
  if (!admin) return closed;
  const [settingRes, sessionRes] = await Promise.all([
    admin.from('site_settings').select('value').eq('key', RECORDING_KEY).maybeSingle(),
    admin
      .from('sessions')
      .select('enrollments(recording_consent_at)')
      .eq('id', sessionId)
      .maybeSingle(),
  ]);
  if (settingRes.error || sessionRes.error) {
    log.error('getSessionRecordingState failed');
    return closed;
  }
  const config = parseRecordingConfig(settingRes.data?.value);
  const consent = sessionRes.data?.enrollments?.recording_consent_at;
  return { config, recorded: config.enabled && Boolean(consent) };
}

export type AdminRecordingItem = RecordingRow & {
  sessionId: string | null;
  position: number | null;
  scheduledAt: string | null;
  childName: string | null;
};

export type AdminRecordingsView = {
  config: RecordingConfig;
  /** null: تعذّر الاتصال بـDaily أو المفتاح غير مضبوط. */
  recordings: AdminRecordingItem[] | null;
};

/** صفحة التسجيلات للإداري: السياسة وقائمة التسجيلات مربوطة بجلساتها (بصلاحيات الإداري عبر RLS). */
export async function getAdminRecordingsView(): Promise<AdminRecordingsView | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const config = await getRecordingConfig();
  const list = await listRecordings(200);
  if (!list) return { config, recordings: null };

  const own = list.filter((r) => sessionIdFromRoom(r.roomName) !== null);
  const ids = [...new Set(own.map((r) => sessionIdFromRoom(r.roomName) as string))];
  const info = new Map<
    string,
    { position: number; scheduledAt: string | null; child: string | null }
  >();
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from('sessions')
      .select('id, position, scheduled_at, enrollments(child_profiles(full_name))')
      .in('id', ids);
    if (error) log.error('getAdminRecordingsView sessions failed', { code: error.code });
    for (const s of data ?? []) {
      info.set(s.id, {
        position: s.position,
        scheduledAt: s.scheduled_at,
        child: s.enrollments?.child_profiles?.full_name ?? null,
      });
    }
  }

  return {
    config,
    recordings: own.map((r) => {
      const sid = sessionIdFromRoom(r.roomName);
      const i = sid ? info.get(sid) : undefined;
      return {
        ...r,
        sessionId: sid,
        position: i?.position ?? null,
        scheduledAt: i?.scheduledAt ?? null,
        childName: i?.child ?? null,
      };
    }),
  };
}
