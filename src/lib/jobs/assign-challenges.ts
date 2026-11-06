import 'server-only';

import { log } from '@/lib/log';
import { createAdminSupabase } from '@/lib/supabase/admin';

export type AssignResult =
  { ok: true; assigned: number } | { ok: false; reason: 'not_configured' | 'failed' };

/** يسند تحدي اليوم لكل اشتراك نشط (دالة القاعدة تفرض: تحدٍّ منشور، لم يُسند للطفل من قبل، يناسب فئته). */
export async function assignDailyChallenges(): Promise<AssignResult> {
  const admin = createAdminSupabase();
  if (!admin) return { ok: false, reason: 'not_configured' };
  const { data, error } = await admin.rpc('assign_daily_challenges');
  if (error) {
    log.error('assign_daily_challenges failed', { code: error.code });
    return { ok: false, reason: 'failed' };
  }
  return { ok: true, assigned: typeof data === 'number' ? data : 0 };
}
