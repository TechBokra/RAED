import 'server-only';

import { deleteRecording, listRecordings } from '@/lib/integrations/daily-client';
import { log } from '@/lib/log';
import {
  expiredRecordings,
  parseRecordingConfig,
  RECORDING_KEY,
  sessionIdFromRoom,
} from '@/lib/recording/policy';
import { createAdminSupabase } from '@/lib/supabase/admin';

/** سقف الحذف في التشغيل الواحد: حذف مئات دفعة واحدة هو شكل الكارثة لو أخطأ الاختيار. نمشي بالتدريج. */
const MAX_PER_RUN = 50;

export type PurgeRecordingsResult =
  | { ok: true; scanned: number; deleted: number; failed: number; retentionDays: number }
  | { ok: false; reason: 'not_configured' | 'no_daily' | 'failed' };

/**
 * حذف تسجيلات الجلسات التي مرّت مدة حفظها (من إعدادات اللوحة).
 * هذه الدالة هي «تُحذف تلقائيًا» التي نعد بها ولي الأمر. تعمل يوميًا، وتعمل أيضًا إن أُغلق التسجيل
 * (الوعد بالحذف قائم على ما سُجّل سابقًا). فشل قراءة الإعداد = لا حذف (لا نفترض مدة).
 * كل حذف يُسجَّل في التدقيق برقم التسجيل وغرفته لا بعددهما: هو الأثر الوحيد لو سأل أحد عن تسجيل.
 */
export async function purgeRecordings(
  actorId: string | null = null,
): Promise<PurgeRecordingsResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, reason: 'not_configured' };
  const key = process.env.DAILY_API_KEY?.trim();
  if (!key || key.length < 20) return { ok: false, reason: 'no_daily' };

  const { data, error } = await admin
    .from('site_settings')
    .select('value')
    .eq('key', RECORDING_KEY)
    .maybeSingle();
  if (error) {
    log.error('purgeRecordings: read setting failed', { code: error.code });
    return { ok: false, reason: 'failed' };
  }
  const { retentionDays } = parseRecordingConfig(data?.value);

  const listed = await listRecordings(500);
  if (!listed) return { ok: false, reason: 'failed' };

  const due = expiredRecordings(listed, retentionDays).slice(0, MAX_PER_RUN);
  const deletedIds: string[] = [];
  const rooms: string[] = [];
  let failed = 0;
  for (const r of due) {
    if (await deleteRecording(r.id)) {
      deletedIds.push(r.id);
      rooms.push(r.roomName);
    } else {
      failed += 1; // يُعاد المحاولة غدًا
    }
  }

  if (deletedIds.length > 0) {
    const { error: auditError } = await admin.from('audit_logs').insert(
      deletedIds.map((id, i) => ({
        actor_id: actorId,
        action: actorId ? 'recording_deleted_manual_purge' : 'recording_deleted_auto',
        entity: 'sessions',
        entity_id: sessionIdFromRoom(rooms[i] ?? ''),
        details: { recording: id, room: rooms[i] ?? '', retentionDays },
      })),
    );
    if (auditError) log.error('purgeRecordings: audit write failed', { code: auditError.code });
  }

  return { ok: true, scanned: listed.length, deleted: deletedIds.length, failed, retentionDays };
}
