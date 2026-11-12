import 'server-only';

import { ageBandFor } from '@/lib/age';
import { cairoLocalToIso, cairoToday } from '@/lib/cairo-time';
import {
  addDays,
  cairoWeekStart,
  type EngagementConfig,
  isActivitySlot,
  parseChallengeOptions,
  parseEngagementConfig,
  parsePassport,
  type Passport,
  phrasesForBand,
  pickPhrase,
} from '@/lib/engagement/engagement';
import { log } from '@/lib/log';
import { createServerSupabase } from '@/lib/supabase/server';

export type PathActivity = {
  id: string;
  assignedFor: string;
  slot: 'challenge' | 'review' | 'mission' | 'preview';
  title: string;
  body: string | null;
  done: boolean;
  /** للتحدي والمراجعة فقط */
  assignmentId?: string;
  prompt?: string;
  /** نوع التحدي (mcq, sequence…) ليعرض الطفل واجهة الإجابة المناسبة */
  challengeType?: string;
  options?: Array<{ id: string; label: string }>;
};

export type WeeklyPath = {
  config: EngagementConfig;
  today: PathActivity | null;
  /** أنشطة سابقة داخل مهلة الإجابة لم تُتمّ بعد (الأحدث أولًا). */
  earlier: PathActivity[];
  weekDone: number;
  passport: Passport | null;
  phrase: string | null;
  /** الموسم الجاري المفعّل (اسم ورسالة) إن وُجد */
  season: { name: string; message: string | null } | null;
};

/**
 * كل ما يخص «رحلة الأسبوع» للطفل. RLS تحصر الصفوف في الطفل نفسه، وقواعد اليوم والنقاط والأختام كلها في القاعدة.
 * null عند تعذّر أي قراءة (لا نعرض أرقامًا ناقصة).
 */
export async function getWeeklyPath(childId: string): Promise<WeeklyPath | null> {
  const supabase = await createServerSupabase();
  if (!supabase) return null;

  const today = cairoToday();
  const configRes = await supabase.rpc('engagement_config');
  if (configRes.error) {
    log.error('engagement_config failed', { code: configRes.error.code });
    return null;
  }
  const config = parseEngagementConfig(configRes.data);
  const weekStart = cairoWeekStart(today);
  const windowStart = addDays(today, -(config.windowDays - 1));
  const from = weekStart < windowStart ? weekStart : windowStart;
  const dayStart = cairoLocalToIso(`${today}T00:00`);
  const dayEnd = cairoLocalToIso(`${addDays(today, 1)}T00:00`);

  const [actsRes, passportRes, phrasesRes, sessionRes, seasonRes, childRes] = await Promise.all([
    supabase
      .from('daily_activities')
      .select(
        'id, assigned_for, slot, title, body, status, challenge_assignments(id, status, challenge_items(prompt, options, type))',
      )
      .eq('child_id', childId)
      .gte('assigned_for', from)
      .lte('assigned_for', today)
      .order('assigned_for', { ascending: false }),
    supabase.rpc('child_passport', { p_child: childId }),
    supabase.from('guide_phrases').select('context, body, age_band').eq('is_active', true),
    dayStart && dayEnd
      ? supabase
          .from('sessions')
          .select('id')
          .gte('scheduled_at', dayStart)
          .lt('scheduled_at', dayEnd)
          .neq('status', 'cancelled')
          .limit(1)
      : Promise.resolve({ data: [], error: null }),
    // الموسم الجاري المفعّل (الأقرب انتهاءً إن تداخل موسمان)؛ زخرفة فقط فلا يُسقط فشلها الصفحة.
    supabase
      .from('seasons')
      .select('name, message')
      .eq('is_active', true)
      .lte('starts_on', today)
      .gte('ends_on', today)
      .order('ends_on', { ascending: true })
      .limit(1),
    supabase.from('child_profiles').select('birth_date').eq('id', childId).maybeSingle(),
  ]);
  if (seasonRes.error) log.error('getWeeklyPath seasons failed', { code: seasonRes.error.code });
  if (
    actsRes.error ||
    passportRes.error ||
    phrasesRes.error ||
    sessionRes.error ||
    childRes.error
  ) {
    log.error('getWeeklyPath failed', {
      code: (
        actsRes.error ??
        passportRes.error ??
        phrasesRes.error ??
        sessionRes.error ??
        childRes.error
      )?.code,
    });
    return null;
  }

  const activities: PathActivity[] = actsRes.data.flatMap((r) => {
    if (!isActivitySlot(r.slot)) return [];
    const ca = r.challenge_assignments;
    const item = ca?.challenge_items;
    const base: PathActivity = {
      id: r.id,
      assignedFor: r.assigned_for,
      slot: r.slot,
      title: r.title,
      body: r.body,
      done: r.status === 'done',
    };
    if (ca && item) {
      base.assignmentId = ca.id;
      base.prompt = item.prompt;
      base.challengeType = item.type;
      base.options = parseChallengeOptions(item.options);
    }
    return [base];
  });

  const todayActivity = activities.find((a) => a.assignedFor === today) ?? null;
  const earlier = activities.filter(
    (a) => a.assignedFor < today && a.assignedFor >= windowStart && !a.done,
  );
  const weekDone = activities.filter((a) => a.done && a.assignedFor >= weekStart).length;

  const sessionToday = (sessionRes.data?.length ?? 0) > 0;
  const context =
    todayActivity?.done && weekDone >= config.weeklyGoal
      ? 'goal_met'
      : todayActivity?.done
        ? 'done'
        : sessionToday && !todayActivity
          ? 'session_day'
          : !todayActivity
            ? 'rest'
            : 'welcome';
  const band = childRes.data ? ageBandFor(childRes.data.birth_date, today) : null;
  const phrase = pickPhrase(
    phrasesForBand(
      phrasesRes.data.map((p) => ({ context: p.context, body: p.body, ageBand: p.age_band })),
      context,
      band,
    ),
    `${childId}:${today}:${context}`,
  );

  return {
    config,
    today: todayActivity,
    earlier,
    weekDone,
    passport: parsePassport(passportRes.data),
    phrase,
    season: seasonRes.error ? null : (seasonRes.data[0] ?? null),
  };
}
