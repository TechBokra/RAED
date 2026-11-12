import 'server-only';

import { type Kpis, parseKpis } from '@/lib/kpis/kpis';
import { parseSignupSources, type SignupSources } from '@/lib/kpis/sources';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * مؤشرات الأداء الحية (دالة `admin_kpis`: لمن يملك canViewReports فقط، أعداد ومتوسطات بلا بيانات شخصية).
 * null عند أي فشل أو شكل غير متوقع، فلا تُعرض أرقام مشكوك فيها.
 */
export async function getAdminKpis(): Promise<Kpis | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_kpis');
  if (error) {
    log.error('admin_kpis failed', { code: error.code });
    return null;
  }
  return parseKpis(data);
}

/**
 * مصادر تسجيل أولياء الأمور (دالة `admin_signup_sources`: canViewReports، أعداد مجمّعة بلا هوية).
 * null عند الفشل أو شكل غير متوقع.
 */
export async function getSignupSources(days = 30): Promise<SignupSources | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_signup_sources', { p_days: days });
  if (error) {
    log.error('admin_signup_sources failed', { code: error.code });
    return null;
  }
  return parseSignupSources(data);
}
