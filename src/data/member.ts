import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';

export type MemberLinkState = {
  linked: boolean;
  /** الكود الجاري (غير المستعمل وغير المنتهي) إن وُجد. */
  code: { value: string; expiresAt: string } | null;
};

/** حالة ربط المستخدم الحالي: مرتبط بولي أمر؟ وإلا فما كوده الجاري. RLS تقصر القراءة على صاحبها. */
export async function getMemberLinkState(): Promise<MemberLinkState | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: child, error: childError } = await supabase
    .from('child_profiles')
    .select('id')
    .is('archived_at', null)
    .maybeSingle();
  if (childError) return null;
  if (child) return { linked: true, code: null };

  const { data: code, error } = await supabase
    .from('member_link_codes')
    .select('code, expires_at')
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return { linked: false, code: code ? { value: code.code, expiresAt: code.expires_at } : null };
}
