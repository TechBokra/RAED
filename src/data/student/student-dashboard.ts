import 'server-only';

import { type AgeBand, ageBandFor } from '@/lib/age';
import { cairoToday } from '@/lib/cairo-time';
import { createServerSupabase } from '@/lib/supabase/server';

export type StudentBadge = {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  awardedAt?: string;
};

export type StudentDashboard = {
  childId: string;
  childName: string;
  /** الفئة العمرية لاختيار ثيم الواجهة؛ null إن خرج العمر عن الفئات. */
  ageBand: AgeBand | null;
  points: number;
  badges: StudentBadge[];
  challenge: {
    assignmentId: string;
    prompt: string;
    challengeType: string;
    options: Array<{ id: string; label: string }>;
    answered: boolean;
  } | null;
  nextSessionAt: string | null;
  nextSessionId: string | null;
  /** اشتراكات فعّالة أو مكتملة (لبطاقة القياس). */
  enrollmentIds: string[];
};

const UPCOMING = ['pending', 'scheduled', 'confirmed'] as const;

/** كل ما يراه الطفل في لوحته. RLS تحصره في ملفه وتحدياته المسندة له فقط (ومفاتيح الإجابة محجوبة عنه). */
export async function getStudentDashboard(): Promise<StudentDashboard | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const { data: child, error: childErr } = await supabase
    .from('child_profiles')
    .select('id, full_name, birth_date')
    .maybeSingle();
  if (childErr || !child) return null;

  const [pointsRes, badgesRes, earnedRes, assignmentRes, sessionRes, enrollRes] = await Promise.all(
    [
      supabase.rpc('child_points', { p_child: child.id }),
      supabase
        .from('badges')
        .select('id, name, description')
        .eq('is_active', true)
        .order('created_at'),
      supabase.from('child_badges').select('badge_id, awarded_at').eq('child_id', child.id),
      supabase
        .from('challenge_assignments')
        .select('id, status, challenge_items(prompt, options, type)')
        .eq('child_id', child.id)
        .eq('assigned_for', cairoToday())
        .maybeSingle(),
      supabase
        .from('sessions')
        .select('id, scheduled_at')
        .in('status', UPCOMING)
        .gt('scheduled_at', new Date(Date.now() - 60 * 60 * 1000).toISOString())
        .order('scheduled_at', { ascending: true })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('enrollments')
        .select('id')
        .eq('child_id', child.id)
        .in('status', ['active', 'completed']),
    ],
  );
  if (
    pointsRes.error ||
    badgesRes.error ||
    earnedRes.error ||
    assignmentRes.error ||
    sessionRes.error ||
    enrollRes.error
  ) {
    return null;
  }

  const earned = new Map(earnedRes.data.map((b) => [b.badge_id, b.awarded_at]));
  const badges: StudentBadge[] = badgesRes.data.map((b) => {
    const at = earned.get(b.id);
    return {
      id: b.id,
      name: b.name,
      description: b.description ?? '',
      earned: at !== undefined,
      ...(at ? { awardedAt: at } : {}),
    };
  });

  const a = assignmentRes.data;
  const item = a?.challenge_items;
  const options = Array.isArray(item?.options)
    ? item.options.flatMap((o) => {
        if (o && typeof o === 'object' && 'id' in o && 'label' in o) {
          const { id, label } = o as { id: unknown; label: unknown };
          if (typeof id === 'string' && typeof label === 'string') return [{ id, label }];
        }
        return [];
      })
    : [];

  return {
    childId: child.id,
    childName: child.full_name,
    ageBand: ageBandFor(child.birth_date, cairoToday()),
    points: typeof pointsRes.data === 'number' ? pointsRes.data : 0,
    badges,
    challenge:
      a && item
        ? {
            assignmentId: a.id,
            prompt: item.prompt,
            challengeType: item.type,
            options,
            answered: a.status === 'answered',
          }
        : null,
    nextSessionAt: sessionRes.data?.scheduled_at ?? null,
    nextSessionId: sessionRes.data?.id ?? null,
    enrollmentIds: enrollRes.data.map((e) => e.id),
  };
}
