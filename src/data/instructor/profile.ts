import 'server-only';

import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type MyProfile = {
  displayName: string;
  status: string;
  approved: {
    bio: string | null;
    specialties: string[];
    yearsExperience: number | null;
    avatarUrl: string | null;
    approvedAt: string | null;
  };
  /** آخر طلب (معلّق أو مرفوض بملاحظة أو معتمد). */
  latest: {
    status: 'pending' | 'approved' | 'rejected';
    bio: string;
    specialties: string[];
    yearsExperience: number;
    avatarUrl: string | null;
    feedback: string | null;
    createdAt: string;
  } | null;
};

/** ملفي: المعتمد وآخر طلب. RLS تحصر الصفين في المدرب نفسه. */
export async function getMyProfile(): Promise<MyProfile | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: ins, error } = await supabase
    .from('instructors')
    .select(
      'id, display_name, status, bio, specialties, years_experience, avatar_url, profile_approved_at',
    )
    .eq('user_id', auth.user.id)
    .maybeSingle();
  if (error || !ins) {
    if (error) log.error('getMyProfile failed', { code: error.code });
    return null;
  }
  const { data: req, error: reqErr } = await supabase
    .from('instructor_profile_requests')
    .select('status, bio, specialties, years_experience, avatar_url, admin_feedback, created_at')
    .eq('instructor_id', ins.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (reqErr) {
    log.error('getMyProfile request failed', { code: reqErr.code });
    return null;
  }
  return {
    displayName: ins.display_name,
    status: ins.status,
    approved: {
      bio: ins.bio,
      specialties: ins.specialties,
      yearsExperience: ins.years_experience,
      avatarUrl: ins.avatar_url,
      approvedAt: ins.profile_approved_at,
    },
    latest: req
      ? {
          status: req.status as 'pending' | 'approved' | 'rejected',
          bio: req.bio,
          specialties: req.specialties,
          yearsExperience: req.years_experience,
          avatarUrl: req.avatar_url,
          feedback: req.admin_feedback,
          createdAt: req.created_at,
        }
      : null,
  };
}
