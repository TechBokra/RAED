import 'server-only';

import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type InstructorStatus = Database['public']['Enums']['instructor_status'];

export type InstructorRow = {
  id: string;
  displayName: string;
  status: InstructorStatus;
  accreditations: Array<{ domain: string; ageBand: string; status: string }>;
};

export type InstructorsAdminData = {
  instructors: InstructorRow[];
  /** حسابات أولياء أمور بلا أبناء: يمكن ترقيتها إلى مدربين. */
  candidates: Array<{ id: string; fullName: string }>;
};

export async function getInstructorsAdmin(): Promise<InstructorsAdminData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [instructorsRes, accRes, guardiansRes, childrenRes] = await Promise.all([
    supabase
      .from('instructors')
      .select('id, display_name, status')
      .order('created_at', { ascending: true }),
    supabase.from('trainer_accreditations').select('instructor_id, domain, age_band, status'),
    supabase
      .from('user_profiles')
      .select('id, full_name')
      .eq('role', 'guardian')
      .is('archived_at', null),
    supabase.from('child_profiles').select('guardian_id'),
  ]);
  if (instructorsRes.error || accRes.error || guardiansRes.error || childrenRes.error) return null;

  const withChildren = new Set(childrenRes.data.map((c) => c.guardian_id));
  return {
    instructors: instructorsRes.data.map((i) => ({
      id: i.id,
      displayName: i.display_name,
      status: i.status,
      accreditations: accRes.data
        .filter((a) => a.instructor_id === i.id)
        .map((a) => ({ domain: a.domain, ageBand: a.age_band, status: a.status })),
    })),
    candidates: guardiansRes.data
      .filter((g) => !withChildren.has(g.id))
      .map((g) => ({ id: g.id, fullName: g.full_name })),
  };
}

export async function getActiveInstructors(): Promise<Array<{
  id: string;
  displayName: string;
}> | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('instructors')
    .select('id, display_name')
    .eq('status', 'active')
    .order('display_name');
  if (error) return null;
  return data.map((i) => ({ id: i.id, displayName: i.display_name }));
}
