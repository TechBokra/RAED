import 'server-only';
import { createServerSupabase } from '@/lib/supabase/server';
import { percent, summarizeFeedback, type FeedbackSummary } from '@/lib/support/stats';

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

const firstName = (full: string | undefined | null) => (full ?? '').split(' ')[0] ?? '';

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
