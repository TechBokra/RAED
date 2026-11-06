import 'server-only';

import { parseScan, type Scan } from '@/lib/data-map/scan';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * فحص حي للقاعدة (دالة `admin_data_map_scan`: لمن يملك canManageSettings فقط، وتعيد أعدادًا لا بيانات شخصية).
 * null عند أي فشل أو شكل غير متوقع، فلا تُعرض أرقام مشكوك فيها.
 */
export async function getDataMapScan(): Promise<Scan | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_data_map_scan');
  if (error) {
    log.error('admin_data_map_scan failed', { code: error.code });
    return null;
  }
  return parseScan(data);
}
