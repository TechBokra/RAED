import 'server-only';

import { type InstructorSuggestion, type SlotStatus } from '@/lib/instructor/availability';
import type { CharterStatus } from '@/lib/instructor/charter';
import { fillPipeline, type PipelineStepState } from '@/lib/instructor/pipeline';
import { createServerSupabase } from '@/lib/supabase/server';
import type { Database } from '@/types/supabase';

export type InstructorStatus = Database['public']['Enums']['instructor_status'];

export type InstructorRow = {
  id: string;
  displayName: string;
  status: InstructorStatus;
  /** سابق لمسار الاعتماد: لا مراحل له ولا بوابة عليه. */
  pipelineExempt: boolean;
  /** ملفه العام معتمد (شرط ظهوره للزوار مع التفعيل). */
  profileApproved: boolean;
  pipeline: PipelineStepState[];
  charter: CharterStatus;
  accreditations: Array<{ domain: string; ageBand: string; status: string }>;
};

export type ProfileRequestRow = {
  id: string;
  instructorName: string;
  bio: string;
  specialties: string[];
  yearsExperience: number;
  avatarUrl: string | null;
  /** صورة معتمدة حاليًا، للمقارنة. */
  currentAvatarUrl: string | null;
  isFirstProfile: boolean;
  createdAt: string;
};

export type InstructorsAdminData = {
  instructors: InstructorRow[];
  /** طلبات ملفات عامة بانتظار المراجعة. */
  profileRequests: ProfileRequestRow[];
  /** حسابات أولياء أمور بلا أبناء: يمكن ترقيتها إلى مدربين. */
  candidates: Array<{ id: string; fullName: string }>;
};

export async function getInstructorsAdmin(): Promise<InstructorsAdminData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const [instructorsRes, accRes, guardiansRes, childrenRes, stepsRes, reqRes, sgRes] =
    await Promise.all([
      supabase
        .from('instructors')
        .select('id, display_name, status, pipeline_exempt, avatar_url, profile_approved_at')
        .order('created_at', { ascending: true }),
      supabase.from('trainer_accreditations').select('instructor_id, domain, age_band, status'),
      supabase
        .from('user_profiles')
        .select('id, full_name')
        .eq('role', 'guardian')
        .is('archived_at', null),
      supabase.from('child_profiles').select('guardian_id'),
      supabase
        .from('trainer_pipeline_steps')
        .select('instructor_id, step, status, score, note, recorded_at'),
      supabase
        .from('instructor_profile_requests')
        .select('id, instructor_id, bio, specialties, years_experience, avatar_url, created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: true }),
      supabase
        .from('trainer_safeguarding')
        .select('instructor_id, charter_version, charter_accepted_at, module_completed_at'),
    ]);
  if (
    instructorsRes.error ||
    accRes.error ||
    guardiansRes.error ||
    childrenRes.error ||
    stepsRes.error ||
    reqRes.error ||
    sgRes.error
  ) {
    return null;
  }

  const withChildren = new Set(childrenRes.data.map((c) => c.guardian_id));
  const byId = new Map(instructorsRes.data.map((i) => [i.id, i]));
  return {
    profileRequests: reqRes.data.map((r) => {
      const ins = byId.get(r.instructor_id);
      return {
        id: r.id,
        instructorName: ins?.display_name ?? 'مدرب',
        bio: r.bio,
        specialties: r.specialties,
        yearsExperience: r.years_experience,
        avatarUrl: r.avatar_url,
        currentAvatarUrl: ins?.avatar_url ?? null,
        isFirstProfile: !ins?.profile_approved_at,
        createdAt: r.created_at,
      };
    }),
    instructors: instructorsRes.data.map((i) => ({
      id: i.id,
      displayName: i.display_name,
      status: i.status,
      pipelineExempt: i.pipeline_exempt,
      profileApproved: i.profile_approved_at !== null,
      pipeline: fillPipeline(
        stepsRes.data
          .filter((r) => r.instructor_id === i.id)
          .map((r) => ({
            step: r.step,
            status: r.status,
            score: r.score,
            note: r.note,
            recordedAt: r.recorded_at,
          })),
      ),
      charter: (() => {
        const sg = sgRes.data.find((r) => r.instructor_id === i.id);
        return {
          signedVersion: sg?.charter_version ?? null,
          signedAt: sg?.charter_accepted_at ?? null,
          moduleCompletedAt: sg?.module_completed_at ?? null,
        };
      })(),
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

const SLOT_STATUSES: readonly SlotStatus[] = ['fits', 'outside', 'no_schedule', 'no_slot'];

/** المدربون المعتمدون لخطة الاشتراك مرتبين بالأنسب، مع ملاءمة الموعد والتعارض والسعة (دالة القاعدة). */
export async function getInstructorSuggestions(
  enrollmentId: string,
): Promise<InstructorSuggestion[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('suggest_instructors', { p_enrollment: enrollmentId });
  if (error) return null;
  return data.map((r) => ({
    instructorId: r.instructor_id,
    displayName: r.display_name,
    slotStatus: SLOT_STATUSES.find((s) => s === r.slot_status) ?? 'no_slot',
    hasConflict: r.has_conflict,
    monthLoad: r.month_load,
    loadOk: r.load_ok,
  }));
}
