import 'server-only';

import { ageInYears } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { createServerSupabase } from '@/lib/supabase/server';

export type MemberLinkState = {
  linked: boolean;
  /** مسار مستقل (راشد): ملفه تحت إدارته هو لا ولي أمر. */
  selfManaged: boolean;
  /** عمره 18 فأكثر فيحق له المسار المستقل. */
  adult: boolean;
  /** الكود الجاري (غير المستعمل وغير المنتهي) إن وُجد. */
  code: { value: string; expiresAt: string } | null;
};

/** حالة ربط المستخدم الحالي: مرتبط بولي أمر أو مستقل؟ وإلا فما كوده الجاري. RLS تقصر القراءة على صاحبها. */
export async function getMemberLinkState(): Promise<MemberLinkState | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [{ data: child, error: childError }, { data: me, error: meError }] = await Promise.all([
    supabase
      .from('child_profiles')
      .select('guardian_id, account_profile_id')
      .is('archived_at', null)
      .maybeSingle(),
    supabase.from('user_profiles').select('birth_date').maybeSingle(),
  ]);
  if (childError || meError) return null;
  const age = me?.birth_date ? ageInYears(me.birth_date, cairoToday()) : null;
  const adult = age !== null && age >= 18;
  if (child) {
    return {
      linked: true,
      selfManaged: child.guardian_id === child.account_profile_id,
      adult,
      code: null,
    };
  }

  const { data: code, error } = await supabase
    .from('member_link_codes')
    .select('code, expires_at')
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return null;
  return {
    linked: false,
    selfManaged: false,
    adult,
    code: code ? { value: code.code, expiresAt: code.expires_at } : null,
  };
}
