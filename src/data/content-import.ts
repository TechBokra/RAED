import 'server-only';

import { BADGE_RULE_TYPES, type BadgeRuleType } from '@/lib/badges/badges';
import { type Band, type DomainId, normalizeForKey } from '@/lib/content-import/cells';
import {
  type ChallengeTypeId,
  decodeChallenge,
  type MissionKindId,
} from '@/lib/content-import/kinds/curriculum';
import type { PhraseValue, SeasonValue } from '@/lib/content-import/kinds/engagement';
import type { ExistingRow } from '@/lib/content-import/plan';
import type { KindId, Refs } from '@/lib/content-import/spec';
import { log } from '@/lib/log';
import { TEXT_SLOTS } from '@/lib/site-texts/slots';
import { type createServerSupabase } from '@/lib/supabase/server';

export type Db = NonNullable<Awaited<ReturnType<typeof createServerSupabase>>>;

export type SessionRef = { id: string; domain: DomainId; programSlug: string; position: number };
export type ProgramRef = { id: string; slug: string; ageBand: Band };

/** معرّفات القاعدة اللازمة لترجمة الأسماء (slug، رقم الجلسة، اسم الموسم) إلى معرّفات عند التطبيق. */
export type IdMaps = {
  programs: Map<string, ProgramRef>;
  sessions: Map<string, SessionRef>;
  seasons: Map<string, { id: string; name: string }>;
};

const PAGE = 1000;

/** يقرأ كل الصفوف على صفحات (حد PostgREST 1000 صف). null عند أي خطأ. */
async function fetchAll<T>(
  label: string,
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { code?: string; message: string } | null }>,
): Promise<T[] | null> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error || !data) {
      log.error(`content-import: ${label} failed`, { code: error?.code });
      return null;
    }
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

export async function loadIdMaps(db: Db): Promise<IdMaps | null> {
  const programs = await fetchAll('programs', (a, b) =>
    db.from('programs').select('id, slug, age_band').order('id').range(a, b),
  );
  const sessions = await fetchAll('sessions', (a, b) =>
    db.from('program_sessions').select('id, program_id, position, domain').order('id').range(a, b),
  );
  const seasons = await fetchAll('seasons', (a, b) =>
    db.from('seasons').select('id, name').order('id').range(a, b),
  );
  if (!programs || !sessions || !seasons) return null;
  const maps: IdMaps = { programs: new Map(), sessions: new Map(), seasons: new Map() };
  const slugById = new Map<string, string>();
  for (const p of programs) {
    slugById.set(p.id, p.slug);
    maps.programs.set(p.slug, { id: p.id, slug: p.slug, ageBand: p.age_band });
  }
  for (const s of sessions) {
    const slug = slugById.get(s.program_id);
    if (slug)
      maps.sessions.set(`${slug}#${s.position}`, {
        id: s.id,
        domain: s.domain,
        programSlug: slug,
        position: s.position,
      });
  }
  for (const s of seasons) maps.seasons.set(normalizeForKey(s.name), { id: s.id, name: s.name });
  return maps;
}

/** مراجع التحقق: ما هو موجود الآن + ما سيأتي في الملف نفسه (الجلسات والمواسم الجديدة). */
export function buildRefs(
  ids: IdMaps,
  incoming: { sessions: readonly string[]; seasons: readonly string[] },
): Refs {
  return {
    programs: new Set(ids.programs.keys()),
    sessions: new Set([...ids.sessions.keys(), ...incoming.sessions]),
    seasons: new Set([...ids.seasons.keys(), ...incoming.seasons.map(normalizeForKey)]),
  };
}

const RULE_IDS = new Set<string>(BADGE_RULE_TYPES.map((t) => t.id));

function badgeRuleFields(
  rule: unknown,
  seasonNameById: ReadonlyMap<string, string>,
): {
  ruleType: BadgeRuleType;
  domain: DomainId | null;
  season: string | null;
  count: number;
} | null {
  if (typeof rule !== 'object' || rule === null) return null;
  const r = rule as { type?: unknown; count?: unknown; domain?: unknown; season?: unknown };
  if (typeof r.type !== 'string' || !RULE_IDS.has(r.type) || typeof r.count !== 'number')
    return null;
  return {
    ruleType: r.type as BadgeRuleType,
    domain: typeof r.domain === 'string' ? (r.domain as DomainId) : null,
    season: typeof r.season === 'string' ? (seasonNameById.get(r.season) ?? null) : null,
    count: r.count,
  };
}

const LOCK_REASON =
  'أُسند هذا التحدي لأطفال: لا يتغير نصه ولا خياراته. أضف تحديًا جديدًا (اتركه بلا معرّف)';
const CHALLENGE_LOCKED = [
  'type',
  'prompt',
  'opt1',
  'opt2',
  'opt3',
  'opt4',
  'opt5',
  'opt6',
  'correct',
];

type Loader = (db: Db, ids: IdMaps) => Promise<ExistingRow[] | null>;

const sessionLabel = (ids: IdMaps) => {
  const byId = new Map<string, SessionRef>();
  for (const s of ids.sessions.values()) byId.set(s.id, s);
  return byId;
};

const LOADERS: Record<KindId, Loader> = {
  async sessions(db, ids) {
    const rows = await fetchAll('sessions', (a, b) =>
      db
        .from('program_sessions')
        .select(
          'id, program_id, position, domain, title, main_goal, sub_goals, core_activity, applied_challenge, status',
        )
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    const slugById = new Map([...ids.programs.values()].map((p) => [p.id, p.slug]));
    return rows.flatMap((r) => {
      const program = slugById.get(r.program_id);
      if (!program) return [];
      const sub = Array.isArray(r.sub_goals) ? r.sub_goals.map((g) => String(g)) : [];
      return [
        {
          id: r.id,
          reviewed: r.status === 'approved',
          status: r.status === 'approved' ? 'معتمدة' : 'مسودة',
          value: {
            program,
            position: r.position,
            domain: r.domain,
            title: r.title,
            mainGoal: r.main_goal,
            subGoals: sub,
            coreActivity: r.core_activity,
            appliedChallenge: r.applied_challenge,
          },
        },
      ];
    });
  },

  async challenges(db, ids) {
    const rows = await fetchAll('challenges', (a, b) =>
      db
        .from('challenge_items')
        .select(
          'id, program_session_id, type, difficulty, prompt, options, status, challenge_answer_keys(correct, explanation)',
        )
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    const bySession = sessionLabel(ids);
    const published = rows.filter((r) => r.status === 'published').map((r) => r.id);
    const assigned = new Set<string>();
    for (let i = 0; i < published.length; i += 200) {
      const { data, error } = await db.rpc('admin_assigned_challenge_ids', {
        p_ids: published.slice(i, i + 200),
      });
      if (error) {
        log.error('content-import: assigned ids failed', { code: error.code });
        return null;
      }
      for (const id of data ?? []) assigned.add(id);
    }
    return rows.flatMap((r) => {
      const s = r.program_session_id ? bySession.get(r.program_session_id) : undefined;
      const key = Array.isArray(r.challenge_answer_keys)
        ? r.challenge_answer_keys[0]
        : r.challenge_answer_keys;
      if (!s || !key || r.type === 'emotion_image') return [];
      const value = decodeChallenge({
        id: r.id,
        program: s.programSlug,
        position: s.position,
        type: r.type as ChallengeTypeId,
        difficulty: r.difficulty,
        prompt: r.prompt,
        options: r.options,
        correct: key.correct,
        explanation: key.explanation,
      });
      if (!value) return [];
      const statusAr =
        r.status === 'published' ? 'منشور' : r.status === 'reviewed' ? 'مراجَع' : 'مسودة';
      return [
        {
          id: r.id,
          value,
          reviewed: r.status !== 'draft',
          status: statusAr,
          ...(assigned.has(r.id)
            ? { locked: { columns: CHALLENGE_LOCKED, reason: LOCK_REASON } }
            : {}),
        },
      ];
    });
  },

  async missions(db, ids) {
    const rows = await fetchAll('missions', (a, b) =>
      db
        .from('engagement_items')
        .select('id, kind, program_session_id, body, status')
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    const bySession = sessionLabel(ids);
    return rows.flatMap((r) => {
      const s = bySession.get(r.program_session_id);
      if (!s) return [];
      return [
        {
          id: r.id,
          reviewed: r.status === 'published',
          status: r.status === 'published' ? 'منشورة' : 'مسودة',
          value: {
            program: s.programSlug,
            position: s.position,
            kind: r.kind as MissionKindId,
            body: r.body,
          },
        },
      ];
    });
  },

  async phrases(db) {
    const rows = await fetchAll('phrases', (a, b) =>
      db
        .from('guide_phrases')
        .select('id, context, age_band, body, is_active')
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    return rows.map((r) => ({
      id: r.id,
      reviewed: false,
      value: {
        id: r.id,
        context: r.context,
        band: r.age_band,
        body: r.body,
        active: r.is_active,
      } as PhraseValue,
    }));
  },

  async seasons(db) {
    const rows = await fetchAll('seasons', (a, b) =>
      db
        .from('seasons')
        .select('id, name, starts_on, ends_on, message, is_active')
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    return rows.map((r) => ({
      id: r.id,
      reviewed: false,
      value: {
        id: r.id,
        name: r.name,
        startsOn: r.starts_on,
        endsOn: r.ends_on,
        message: r.message,
        active: r.is_active,
      } as SeasonValue,
    }));
  },

  async badges(db, ids) {
    const rows = await fetchAll('badges', (a, b) =>
      db
        .from('badges')
        .select('id, code, name, description, rule, is_active')
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    const nameById = new Map([...ids.seasons.values()].map((s) => [s.id, s.name]));
    return rows.flatMap((r) => {
      const f = badgeRuleFields(r.rule, nameById);
      if (!f) return [];
      return [
        {
          id: r.id,
          reviewed: false,
          value: {
            code: r.code,
            name: r.name,
            description: r.description,
            ...f,
            active: r.is_active,
          },
        },
      ];
    });
  },

  async faq(db) {
    const rows = await fetchAll('faq', (a, b) =>
      db
        .from('faq_items')
        .select('id, slug, category, question, answer, points, sort_order, is_published')
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    return rows.map((r) => ({
      id: r.id,
      reviewed: false,
      value: {
        slug: r.slug,
        category: r.category,
        question: r.question,
        answer: r.answer,
        points: r.points,
        sortOrder: r.sort_order,
        active: r.is_published,
      },
    }));
  },

  async pagetexts(db) {
    const rows = await fetchAll('pagetexts', (a, b) =>
      db.from('site_texts').select('key, value, is_active').order('key').range(a, b),
    );
    if (!rows) return null;
    const stored = new Map(rows.map((r) => [r.key, r]));
    // كل موضع معروف في السجل يظهر، بنصه المعدَّل إن وُجد وإلا الافتراضي.
    return TEXT_SLOTS.map((slot) => {
      const o = stored.get(slot.key);
      return {
        id: slot.key,
        reviewed: false,
        status: o ? (o.is_active ? 'معدَّل منشور' : 'معدَّل غير منشور') : 'افتراضي الموقع',
        value: { key: slot.key, text: o?.value ?? slot.text, active: o ? o.is_active : null },
      };
    });
  },

  async offerings(db) {
    const rows = await fetchAll('offerings', (a, b) =>
      db
        .from('offerings')
        .select(
          'id, slug, kind, title, domain, category, age_min, age_max, audience, goal, description, topics, activities, duration_note, price_note, notes, source, sort_order, status',
        )
        .order('id')
        .range(a, b),
    );
    if (!rows) return null;
    return rows.map((r) => ({
      id: r.id,
      reviewed: false,
      value: {
        slug: r.slug,
        kind: r.kind,
        title: r.title,
        domain: r.domain,
        category: r.category,
        ageMin: r.age_min,
        ageMax: r.age_max,
        audience: r.audience,
        goal: r.goal,
        description: r.description,
        topics: r.topics,
        activities: r.activities,
        durationNote: r.duration_note,
        priceNote: r.price_note,
        notes: r.notes,
        source: r.source,
        sortOrder: r.sort_order,
        active: r.status === 'published',
      },
    }));
  },
};

/** المحتوى الحالي لنوع واحد (null عند تعذّر القراءة). */
export async function loadExisting(
  db: Db,
  kind: KindId,
  ids: IdMaps,
): Promise<ExistingRow[] | null> {
  return LOADERS[kind](db, ids);
}
