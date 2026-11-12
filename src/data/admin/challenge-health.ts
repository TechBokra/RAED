import 'server-only';

import { parsePoolHealth, type PoolHealth } from '@/lib/challenges/pool-health';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * صحة مخزون التحديات (دالة `admin_challenge_pool_health`: لمن يملك canManageContent، أعداد فقط).
 * null عند أي فشل، فلا تُعرض أرقام مشكوك فيها.
 */
export async function getChallengePoolHealth(): Promise<PoolHealth | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_challenge_pool_health');
  if (error) {
    log.error('admin_challenge_pool_health failed', { code: error.code });
    return null;
  }
  return parsePoolHealth(data);
}
