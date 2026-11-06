import 'server-only';

import { log } from '@/lib/log';
import { createAdminSupabase } from '@/lib/supabase/admin';

export type RemindersResult =
  { ok: true; reminded: number } | { ok: false; reason: 'not_configured' | 'failed' };

/**
 * يرسل تذكيرًا داخل المنصة (ولي الأمر والطفل والمدرب) لكل جلسة مثبَّتة خلال الـ24 ساعة القادمة.
 * دالة القاعدة تفرض: اشتراك فعّال، لم يُرسل تذكير لهذا الموعد من قبل، وتعيد الضبط عند تغيّر الموعد.
 */
export async function sendSessionReminders(): Promise<RemindersResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, reason: 'not_configured' };
  const { data, error } = await admin.rpc('send_session_reminders');
  if (error) {
    log.error('send_session_reminders failed', { code: error.code });
    return { ok: false, reason: 'failed' };
  }
  return { ok: true, reminded: typeof data === 'number' ? data : 0 };
}
