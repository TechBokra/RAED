import 'server-only';

import { log } from '@/lib/log';
import { type ChildProgress, parseChildProgress } from '@/lib/progress/child-progress';
import { createServerSupabase } from '@/lib/supabase/server';

/**
 * تقدّم الطفل من دالة القاعدة child_progress (تتحقق من الصلاحية: الطفل، ولي أمره، مدربه، الإدارة).
 * لحساب الطفل نفسه لا يرجع مفتاح review (الغياب وعدم تحقق الأهداف): لا درجات سلبية في واجهة الطفل.
 * null = تعذّر التحميل أو لا صلاحية.
 */
export async function getChildProgress(childId: string): Promise<ChildProgress | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('child_progress', { p_child: childId });
  if (error) {
    log.error('getChildProgress failed', { code: error.code });
    return null;
  }
  return parseChildProgress(data);
}

/** معرّف الطفل لحساب الطالب الحالي (RLS تقصره على ملفه). */
export async function getOwnChildId(): Promise<{ id: string; fullName: string } | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('child_profiles')
    .select('id, full_name')
    .maybeSingle();
  if (error || !data) return null;
  return { id: data.id, fullName: data.full_name };
}

/** اسم الطفل (RLS تقصر الوصول: ولي الأمر، الطفل، مدربه، الإدارة). */
export async function getChildName(childId: string): Promise<string | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('child_profiles')
    .select('full_name')
    .eq('id', childId)
    .maybeSingle();
  return error || !data ? null : data.full_name;
}
