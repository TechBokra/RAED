import 'server-only';

import type { RequestStatus } from '@/lib/join-requests/schemas';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type JoinRequestRow = {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  birthDate: string;
  gender: string | null;
  degree: string;
  major: string;
  university: string;
  graduationYear: number;
  hasExperience: boolean;
  experienceYears: number | null;
  experienceDescription: string | null;
  experienceAgeBands: string[];
  domains: string[];
  preferredAgeBands: string[];
  techSkills: string[];
  status: RequestStatus;
  reviewNote: string | null;
  createdAt: string;
};

/** طلبات الانضمام (الأحدث أولًا). RLS تقصرها على من يملك صلاحية المدربين. null = تعذّر التحميل. */
export async function getJoinRequests(): Promise<JoinRequestRow[] | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('join_requests')
    .select(
      'id, full_name, phone, email, city, birth_date, gender, degree, major, university, graduation_year, has_experience, experience_years, experience_description, experience_age_bands, domains, preferred_age_bands, tech_skills, status, review_note, created_at',
    )
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) {
    log.error('getJoinRequests failed', { code: error.code });
    return null;
  }
  return data.map((r) => ({
    id: r.id,
    fullName: r.full_name,
    phone: r.phone,
    email: r.email,
    city: r.city,
    birthDate: r.birth_date,
    gender: r.gender,
    degree: r.degree,
    major: r.major,
    university: r.university,
    graduationYear: r.graduation_year,
    hasExperience: r.has_experience,
    experienceYears: r.experience_years,
    experienceDescription: r.experience_description,
    experienceAgeBands: r.experience_age_bands,
    domains: r.domains,
    preferredAgeBands: r.preferred_age_bands,
    techSkills: r.tech_skills,
    status: r.status as RequestStatus,
    reviewNote: r.review_note,
    createdAt: r.created_at,
  }));
}
