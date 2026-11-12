import 'server-only';

import { log } from '@/lib/log';
import {
  parseSafeguardingConfig,
  SAFEGUARDING_KEY,
  type SafeguardingConfig,
} from '@/lib/safeguarding/policy';
import { createServerSupabase } from '@/lib/supabase/server';

/** إعداد البروتوكول (غير عام: يقرؤه الإداريون فقط). عند الفشل: null فلا نعرض إعدادًا مضلّلًا. */
export async function getSafeguardingConfig(): Promise<SafeguardingConfig | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('site_settings')
    .select('value')
    .eq('key', SAFEGUARDING_KEY)
    .maybeSingle();
  if (error) {
    log.error('getSafeguardingConfig failed', { code: error.code });
    return null;
  }
  return parseSafeguardingConfig(data?.value);
}

export type OfficerOption = { id: string; name: string };

/** من يصلح مسؤول حماية: إداري فعّال يملك صلاحية البلاغات (أو المدير العام). */
export async function getOfficerOptions(): Promise<OfficerOption[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, full_name, role, admin_roles(permissions)')
    .in('role', ['super_admin', 'general_supervisor'])
    .is('archived_at', null)
    .is('suspended_at', null)
    .order('full_name');
  if (error) {
    log.error('getOfficerOptions failed', { code: error.code });
    return null;
  }
  return data
    .filter(
      (u) => u.role === 'super_admin' || u.admin_roles?.permissions?.includes('canManageIncidents'),
    )
    .map((u) => ({ id: u.id, name: u.full_name }));
}
