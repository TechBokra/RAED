import 'server-only';

import { firstName } from '@/lib/format';
import {
  type AbsenceKind,
  parseSupervisionOverview,
  type SupervisionOverview,
} from '@/lib/quality/supervision';
import { type FeedbackSummary, percent, summarizeFeedback } from '@/lib/session-support/stats';
import { createServerSupabase } from '@/lib/supabase/server';

export type FeedbackItem = {
  id: string;
  fromRole: string;
  childFirstName: string;
  sessionPosition: number;
  understanding: number;
  comfort: number;
  wantsToContinue: boolean;
  comment: string | null;
  createdAt: string;
};

export type SampleSession = {
  id: string;
  position: number;
  scheduledAt: string | null;
  childFirstName: string;
  attendance: string | null;
  participation: number | null;
  objectivesMet: string | null;
  summary: string | null;
  homeRecommendation: string | null;
};

export type QaReviewItem = {
  id: string;
  sessionPosition: number;
  childFirstName: string;
  score: number;
  notes: string | null;
  createdAt: string;
};

export type QualityOverview = {
  feedback: FeedbackSummary;
  recentFeedback: FeedbackItem[];
  completedSessions: number;
  reportsCount: number;
  attendancePct: number | null;
  samples: SampleSession[];
  reviews: QaReviewItem[];
};

/** أرقام الجودة والتشغيل الحقيقية. null عند فشل أي استعلام (لا أرقام ناقصة تبدو كاملة). */
export async function getQualityOverview(): Promise<QualityOverview | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const head = { count: 'exact', head: true } as const;

  const [allFeedback, recent, completed, reports, present, sampleRes, reviewsRes] =
    await Promise.all([
      supabase
        .from('session_feedback')
        .select('understanding, comfort, wants_to_continue')
        .limit(2000),
      supabase
        .from('session_feedback')
        .select(
          'id, from_role, understanding, comfort, wants_to_continue, comment, created_at, sessions(position, enrollments(child_profiles(full_name)))',
        )
        .order('created_at', { ascending: false })
        .limit(20),
      supabase.from('sessions').select('id', head).eq('status', 'completed'),
      supabase.from('session_reports').select('id', head),
      supabase.from('session_reports').select('id', head).eq('attendance', 'present'),
      supabase
        .from('sessions')
        .select(
          'id, position, scheduled_at, enrollments(child_profiles(full_name)), session_reports(attendance, participation, objectives_met, summary, home_recommendation), session_qa_reviews(id)',
        )
        .eq('status', 'completed')
        .order('scheduled_at', { ascending: false })
        .limit(40),
      supabase
        .from('session_qa_reviews')
        .select(
          'id, score, notes, created_at, sessions(position, enrollments(child_profiles(full_name)))',
        )
        .order('created_at', { ascending: false })
        .limit(20),
    ]);
  const all = [allFeedback, recent, completed, reports, present, sampleRes, reviewsRes];
  if (all.some((r) => r.error)) return null;

  const one = <T>(v: T | T[] | null): T | null => (Array.isArray(v) ? (v[0] ?? null) : v);

  return {
    feedback: summarizeFeedback(
      (allFeedback.data ?? []).map((f) => ({
        understanding: f.understanding,
        comfort: f.comfort,
        wantsToContinue: f.wants_to_continue,
      })),
    ),
    recentFeedback: (recent.data ?? []).map((f) => ({
      id: f.id,
      fromRole: f.from_role,
      childFirstName: firstName(f.sessions?.enrollments?.child_profiles?.full_name),
      sessionPosition: f.sessions?.position ?? 0,
      understanding: f.understanding,
      comfort: f.comfort,
      wantsToContinue: f.wants_to_continue,
      comment: f.comment,
      createdAt: f.created_at,
    })),
    completedSessions: completed.count ?? 0,
    reportsCount: reports.count ?? 0,
    attendancePct: percent(present.count ?? 0, reports.count ?? 0),
    // عينات للمراجعة: جلسات مكتملة لم تُراجَع جودتها بعد.
    samples: (sampleRes.data ?? [])
      .filter((s) => (s.session_qa_reviews ?? []).length === 0)
      .slice(0, 15)
      .map((s) => {
        const r = one(s.session_reports);
        return {
          id: s.id,
          position: s.position,
          scheduledAt: s.scheduled_at,
          childFirstName: firstName(s.enrollments?.child_profiles?.full_name),
          attendance: r?.attendance ?? null,
          participation: r?.participation ?? null,
          objectivesMet: r?.objectives_met ?? null,
          summary: r?.summary ?? null,
          homeRecommendation: r?.home_recommendation ?? null,
        };
      }),
    reviews: (reviewsRes.data ?? []).map((r) => ({
      id: r.id,
      sessionPosition: r.sessions?.position ?? 0,
      childFirstName: firstName(r.sessions?.enrollments?.child_profiles?.full_name),
      score: r.score,
      notes: r.notes,
      createdAt: r.created_at,
    })),
  };
}

export type AbsenceRow = {
  id: string;
  instructorName: string;
  kind: AbsenceKind;
  justified: boolean;
  reason: string;
  originalScheduledAt: string;
  createdAt: string;
};

export type OverdueSession = {
  id: string;
  position: number;
  scheduledAt: string;
  instructorName: string;
  childFirstName: string;
};

export type SupervisionData = {
  overview: SupervisionOverview;
  absences: AbsenceRow[];
  /** جلسات فات موعدها دون تقرير ولا تسجيل غياب: قد تحتاج تسجيل عدم حضور المدرب. */
  overdue: OverdueSession[];
};

const KINDS = new Set<string>(['notice', 'late', 'no_show']);

/** مؤشرات الإشراف وسجل الغياب والجلسات الفائتة. null عند أي فشل. */
export async function getSupervisionData(): Promise<SupervisionData | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;
  const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const [ovRes, absRes, overdueRes] = await Promise.all([
    supabase.rpc('quality_supervision_overview'),
    supabase
      .from('instructor_absences')
      .select(
        'id, kind, justified, reason, original_scheduled_at, created_at, instructors(display_name)',
      )
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('sessions')
      .select(
        'id, position, scheduled_at, instructors(display_name), enrollments(child_profiles(full_name))',
      )
      .in('status', ['pending', 'scheduled', 'confirmed'])
      .not('instructor_id', 'is', null)
      .lt('scheduled_at', cutoff)
      .order('scheduled_at', { ascending: false })
      .limit(20),
  ]);
  if (ovRes.error || absRes.error || overdueRes.error) return null;
  const overview = parseSupervisionOverview(ovRes.data);
  if (!overview) return null;
  return {
    overview,
    absences: absRes.data
      .filter((a) => KINDS.has(a.kind))
      .map((a) => ({
        id: a.id,
        instructorName: a.instructors?.display_name ?? 'مدرب',
        kind: a.kind as AbsenceKind,
        justified: a.justified,
        reason: a.reason,
        originalScheduledAt: a.original_scheduled_at,
        createdAt: a.created_at,
      })),
    overdue: overdueRes.data.flatMap((s) =>
      s.scheduled_at
        ? [
            {
              id: s.id,
              position: s.position,
              scheduledAt: s.scheduled_at,
              instructorName: s.instructors?.display_name ?? 'مدرب',
              childFirstName: firstName(s.enrollments?.child_profiles?.full_name),
            },
          ]
        : [],
    ),
  };
}
