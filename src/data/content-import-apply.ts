import 'server-only';

import { buildBadgeRule } from '@/lib/badges/badges';
import { DOMAIN_RULE_TYPES } from '@/lib/badges/badges';
import { normalizeForKey } from '@/lib/content-import/cells';
import {
  type ChallengeValue,
  encodeChallenge,
  type MissionValue,
  type SessionValue,
} from '@/lib/content-import/kinds/curriculum';
import type { BadgeValue, PhraseValue, SeasonValue } from '@/lib/content-import/kinds/engagement';
import type { PageTextValue } from '@/lib/content-import/kinds/pagetexts';
import type { FaqValue, OfferingValue } from '@/lib/content-import/kinds/site';
import type { KindPlan, PlannedRow } from '@/lib/content-import/plan';
import type { KindId } from '@/lib/content-import/spec';
import { dbUserMessage } from '@/lib/db-errors';
import { log } from '@/lib/log';
import { newFaqSlug } from '@/lib/site/faq';
import type { Json } from '@/types/supabase';

import { type Db, type IdMaps, loadIdMaps } from './content-import';

export type Failure = { n: number; label: string; message: string };
export type KindResult = { kind: KindId; added: number; updated: number; failed: Failure[] };

const CHUNK = 100;
type DbError = { code?: string | undefined; message: string };
type Item<T> = { row: PlannedRow; payload: T };

/** يكتب على دفعات؛ إن فشلت دفعة أعاد كتابتها صفًّا صفًّا ليعزل الصف المعيب بدل إسقاط الباقي. */
async function writeItems<T>(
  label: string,
  items: readonly Item<T>[],
  op: (payloads: T[]) => PromiseLike<{ error: DbError | null }>,
  failed: Failure[],
): Promise<Item<T>[]> {
  const done: Item<T>[] = [];
  for (let i = 0; i < items.length; i += CHUNK) {
    const chunk = items.slice(i, i + CHUNK);
    const { error } = await op(chunk.map((c) => c.payload));
    if (!error) {
      done.push(...chunk);
      continue;
    }
    log.warn(`content-import: ${label} chunk failed, retrying per row`, { code: error.code });
    for (const item of chunk) {
      const single = await op([item.payload]);
      if (single.error) {
        log.error(`content-import: ${label} row failed`, { code: single.error.code });
        failed.push({ n: item.row.n, label: item.row.label, message: dbUserMessage(single.error) });
      } else done.push(item);
    }
  }
  return done;
}

const writable = (plan: KindPlan): PlannedRow[] =>
  plan.rows.filter((r) => r.action === 'add' || r.action === 'update');

async function applySessions(
  db: Db,
  plan: KindPlan,
  ids: IdMaps,
  failed: Failure[],
): Promise<PlannedRow[]> {
  const base = (row: PlannedRow) => {
    const v = row.value as SessionValue;
    const program = ids.programs.get(v.program);
    if (!program) return null;
    return {
      program_id: program.id,
      position: v.position,
      domain: v.domain,
      title: v.title,
      main_goal: v.mainGoal,
      sub_goals: v.subGoals as Json,
      core_activity: v.coreActivity,
      applied_challenge: v.appliedChallenge,
    };
  };
  const plain: Item<NonNullable<ReturnType<typeof base>>>[] = [];
  const reverted: Item<
    NonNullable<ReturnType<typeof base>> & { status: 'draft'; approved_by: null; approved_at: null }
  >[] = [];
  for (const row of writable(plan)) {
    const b = base(row);
    if (!b) continue;
    if (row.revert)
      reverted.push({
        row,
        payload: { ...b, status: 'draft', approved_by: null, approved_at: null },
      });
    else plain.push({ row, payload: b });
  }
  const opts = { onConflict: 'program_id,position' } as const;
  const a = await writeItems(
    'sessions',
    plain,
    (p) => db.from('program_sessions').upsert(p, opts),
    failed,
  );
  const b = await writeItems(
    'sessions/revert',
    reverted,
    (p) => db.from('program_sessions').upsert(p, opts),
    failed,
  );
  return [...a, ...b].map((i) => i.row);
}

const STRUCTURAL = [
  'program',
  'position',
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

async function applyChallenges(
  db: Db,
  plan: KindPlan,
  ids: IdMaps,
  userId: string,
  failed: Failure[],
): Promise<PlannedRow[]> {
  type ItemPayload = {
    id: string;
    domain: SessionRef['domain'];
    age_band: '6-9' | '10-12' | '13-15' | '16-18';
    program_session_id: string;
    type: ChallengeValue['type'];
    difficulty: number;
    prompt: string;
    options: Json;
    created_by?: string;
    status?: 'draft';
  };
  type SessionRef = { domain: 'psychological' | 'social' | 'religious' | 'health' | 'personal' };
  const full: Item<ItemPayload>[] = [];
  const keys = new Map<string, { item_id: string; correct: Json; explanation: string | null }>();
  const light: PlannedRow[] = [];
  for (const row of writable(plan)) {
    const v = row.value as ChallengeValue;
    const session = ids.sessions.get(`${v.program}#${v.position}`);
    const program = ids.programs.get(v.program);
    if (!session || !program) continue;
    const isAdd = row.action === 'add';
    if (!isAdd && !row.changed.some((c) => STRUCTURAL.includes(c))) {
      light.push(row);
      continue;
    }
    const id = row.existingId ?? crypto.randomUUID();
    const enc = encodeChallenge(v);
    full.push({
      row,
      payload: {
        id,
        domain: session.domain,
        age_band: program.ageBand,
        program_session_id: session.id,
        type: v.type,
        difficulty: v.difficulty,
        prompt: v.prompt,
        options: enc.options as Json,
        ...(isAdd ? { created_by: userId } : {}),
        ...(isAdd || row.revert ? { status: 'draft' as const } : {}),
      },
    });
    keys.set(id, { item_id: id, correct: enc.correct as Json, explanation: v.explanation });
  }
  const itemsDone = await writeItems(
    'challenges',
    full,
    (p) => db.from('challenge_items').upsert(p, { onConflict: 'id' }),
    failed,
  );
  const keyItems = itemsDone.map((i) => ({
    row: i.row,
    payload: keys.get(i.payload.id) as NonNullable<ReturnType<typeof keys.get>>,
  }));
  const keysDone = await writeItems(
    'challenge keys',
    keyItems,
    (p) => db.from('challenge_answer_keys').upsert(p, { onConflict: 'item_id' }),
    failed,
  );

  // تغييرات خفيفة (صعوبة/شرح فقط): تحديث مباشر لا يمسّ الخيارات ولا معرّفاتها
  const lightDone: PlannedRow[] = [];
  for (const row of light) {
    const v = row.value as ChallengeValue;
    const id = row.existingId as string;
    let error: DbError | null = null;
    if (row.changed.includes('difficulty') || row.revert) {
      const patch: { difficulty?: number; status?: 'draft' } = {};
      if (row.changed.includes('difficulty')) patch.difficulty = v.difficulty;
      if (row.revert) patch.status = 'draft';
      error = (await db.from('challenge_items').update(patch).eq('id', id)).error;
    }
    if (!error && row.changed.includes('explanation')) {
      error = (
        await db
          .from('challenge_answer_keys')
          .update({ explanation: v.explanation })
          .eq('item_id', id)
      ).error;
    }
    if (error) failed.push({ n: row.n, label: row.label, message: dbUserMessage(error) });
    else lightDone.push(row);
  }
  return [...keysDone.map((i) => i.row), ...lightDone];
}

async function applyMissions(
  db: Db,
  plan: KindPlan,
  ids: IdMaps,
  userId: string,
  failed: Failure[],
): Promise<PlannedRow[]> {
  const adds: Item<{
    kind: MissionValue['kind'];
    program_session_id: string;
    body: string;
    created_by: string;
  }>[] = [];
  const upd: Item<{ kind: MissionValue['kind']; program_session_id: string; body: string }>[] = [];
  const rev: Item<{
    kind: MissionValue['kind'];
    program_session_id: string;
    body: string;
    status: 'draft';
  }>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as MissionValue;
    const s = ids.sessions.get(`${v.program}#${v.position}`);
    if (!s) continue;
    const base = { kind: v.kind, program_session_id: s.id, body: v.body };
    if (row.action === 'add') adds.push({ row, payload: { ...base, created_by: userId } });
    else if (row.revert) rev.push({ row, payload: { ...base, status: 'draft' } });
    else upd.push({ row, payload: base });
  }
  const opts = { onConflict: 'kind,program_session_id' } as const;
  const out = [
    ...(await writeItems(
      'missions/add',
      adds,
      (p) => db.from('engagement_items').upsert(p, opts),
      failed,
    )),
    ...(await writeItems(
      'missions/update',
      upd,
      (p) => db.from('engagement_items').upsert(p, opts),
      failed,
    )),
    ...(await writeItems(
      'missions/revert',
      rev,
      (p) => db.from('engagement_items').upsert(p, opts),
      failed,
    )),
  ];
  return out.map((i) => i.row);
}

async function applyPhrases(db: Db, plan: KindPlan, failed: Failure[]): Promise<PlannedRow[]> {
  const adds: Item<{
    context: PhraseValue['context'];
    age_band: PhraseValue['band'];
    body: string;
    is_active: boolean;
  }>[] = [];
  const upd: Item<{
    id: string;
    context: PhraseValue['context'];
    age_band: PhraseValue['band'];
    body: string;
    is_active: boolean;
  }>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as PhraseValue;
    const base = {
      context: v.context,
      age_band: v.band,
      body: v.body,
      is_active: v.active ?? false,
    };
    if (row.action === 'add') adds.push({ row, payload: base });
    else upd.push({ row, payload: { id: row.existingId as string, ...base } });
  }
  return [
    ...(await writeItems('phrases/add', adds, (p) => db.from('guide_phrases').insert(p), failed)),
    ...(await writeItems(
      'phrases/update',
      upd,
      (p) => db.from('guide_phrases').upsert(p, { onConflict: 'id' }),
      failed,
    )),
  ].map((i) => i.row);
}

async function applySeasons(
  db: Db,
  plan: KindPlan,
  userId: string,
  failed: Failure[],
): Promise<PlannedRow[]> {
  const adds: Item<{
    name: string;
    starts_on: string;
    ends_on: string;
    message: string | null;
    is_active: boolean;
    created_by: string;
  }>[] = [];
  const upd: Item<{
    id: string;
    name: string;
    starts_on: string;
    ends_on: string;
    message: string | null;
    is_active: boolean;
  }>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as SeasonValue;
    const base = {
      name: v.name,
      starts_on: v.startsOn,
      ends_on: v.endsOn,
      message: v.message,
      is_active: v.active ?? false,
    };
    if (row.action === 'add') adds.push({ row, payload: { ...base, created_by: userId } });
    else upd.push({ row, payload: { id: row.existingId as string, ...base } });
  }
  return [
    ...(await writeItems('seasons/add', adds, (p) => db.from('seasons').insert(p), failed)),
    ...(await writeItems(
      'seasons/update',
      upd,
      (p) => db.from('seasons').upsert(p, { onConflict: 'id' }),
      failed,
    )),
  ].map((i) => i.row);
}

async function applyBadges(
  db: Db,
  plan: KindPlan,
  ids: IdMaps,
  failed: Failure[],
): Promise<PlannedRow[]> {
  const items: Item<{
    code: string;
    name: string;
    description: string | null;
    rule: Json;
    is_active: boolean;
  }>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as BadgeValue;
    const seasonId = v.season ? (ids.seasons.get(normalizeForKey(v.season))?.id ?? '') : '';
    if (v.ruleType === 'season_activities' && seasonId === '') {
      failed.push({ n: row.n, label: row.label, message: 'الموسم غير موجود' });
      continue;
    }
    const rule = buildBadgeRule({
      ruleType: v.ruleType,
      domain: DOMAIN_RULE_TYPES.includes(v.ruleType) ? (v.domain ?? '') : '',
      count: v.count,
      season: seasonId,
    });
    items.push({
      row,
      payload: {
        code: v.code,
        name: v.name,
        description: v.description,
        rule: rule as Json,
        is_active: v.active ?? false,
      },
    });
  }
  return (
    await writeItems(
      'badges',
      items,
      (p) => db.from('badges').upsert(p, { onConflict: 'code' }),
      failed,
    )
  ).map((i) => i.row);
}

async function applyFaq(db: Db, plan: KindPlan, failed: Failure[]): Promise<PlannedRow[]> {
  const items: Item<{
    slug: string;
    category: FaqValue['category'];
    question: string;
    answer: string;
    points: string[];
    sort_order: number;
    is_published: boolean;
  }>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as FaqValue;
    items.push({
      row,
      payload: {
        slug: v.slug ?? newFaqSlug(),
        category: v.category,
        question: v.question,
        answer: v.answer,
        points: v.points,
        sort_order: v.sortOrder,
        is_published: v.active ?? false,
      },
    });
  }
  return (
    await writeItems(
      'faq',
      items,
      (p) => db.from('faq_items').upsert(p, { onConflict: 'slug' }),
      failed,
    )
  ).map((i) => i.row);
}

async function applyPageTexts(
  db: Db,
  plan: KindPlan,
  userId: string,
  failed: Failure[],
): Promise<PlannedRow[]> {
  const items: Item<{
    key: string;
    value: string;
    is_active: boolean;
    updated_by: string;
    updated_at: string;
  }>[] = [];
  const now = new Date().toISOString();
  for (const row of writable(plan)) {
    const v = row.value as PageTextValue;
    items.push({
      row,
      payload: {
        key: v.key,
        value: v.text,
        is_active: v.active ?? false,
        updated_by: userId,
        updated_at: now,
      },
    });
  }
  return (
    await writeItems(
      'pagetexts',
      items,
      (p) => db.from('site_texts').upsert(p, { onConflict: 'key' }),
      failed,
    )
  ).map((i) => i.row);
}

async function applyOfferings(db: Db, plan: KindPlan, failed: Failure[]): Promise<PlannedRow[]> {
  const items: Item<Record<string, unknown>>[] = [];
  for (const row of writable(plan)) {
    const v = row.value as OfferingValue;
    items.push({
      row,
      payload: {
        slug: v.slug,
        kind: v.kind,
        title: v.title,
        domain: v.domain,
        category: v.category,
        age_min: v.ageMin,
        age_max: v.ageMax,
        audience: v.audience,
        goal: v.goal,
        description: v.description,
        topics: v.topics,
        activities: v.activities,
        duration_note: v.durationNote,
        price_note: v.priceNote,
        notes: v.notes,
        source: v.source,
        sort_order: v.sortOrder,
        status: v.active ? 'published' : 'draft',
      },
    });
  }
  return (
    await writeItems(
      'offerings',
      items,
      (p) => db.from('offerings').upsert(p as never, { onConflict: 'slug' }),
      failed,
    )
  ).map((i) => i.row);
}

/**
 * يطبّق الخطط بالترتيب (الجلسات ← المواسم ← ما يعتمد عليهما). كل خطوة آمنة للإعادة:
 * إن انقطعت في المنتصف تُعاد الدفعة نفسها فيُستكمل الباقي ويبقى المنجز كما هو.
 */
export async function applyPlans(
  db: Db,
  userId: string,
  plans: readonly KindPlan[],
  ids: IdMaps,
): Promise<KindResult[] | null> {
  const results: KindResult[] = [];
  let maps = ids;
  const byKind = new Map(plans.map((p) => [p.kind, p]));
  const order: KindId[] = [
    'sessions',
    'seasons',
    'challenges',
    'missions',
    'phrases',
    'badges',
    'faq',
    'offerings',
    'pagetexts',
  ];
  for (const kind of order) {
    const plan = byKind.get(kind);
    if (!plan) continue;
    const failed: Failure[] = [];
    let done: PlannedRow[] = [];
    switch (kind) {
      case 'sessions':
        done = await applySessions(db, plan, maps, failed);
        break;
      case 'seasons':
        done = await applySeasons(db, plan, userId, failed);
        break;
      case 'challenges':
        done = await applyChallenges(db, plan, maps, userId, failed);
        break;
      case 'missions':
        done = await applyMissions(db, plan, maps, userId, failed);
        break;
      case 'phrases':
        done = await applyPhrases(db, plan, failed);
        break;
      case 'badges':
        done = await applyBadges(db, plan, maps, failed);
        break;
      case 'faq':
        done = await applyFaq(db, plan, failed);
        break;
      case 'offerings':
        done = await applyOfferings(db, plan, failed);
        break;
      case 'pagetexts':
        done = await applyPageTexts(db, plan, userId, failed);
        break;
    }
    results.push({
      kind,
      added: done.filter((r) => r.action === 'add').length,
      updated: done.filter((r) => r.action === 'update').length,
      failed,
    });
    // الجلسات والمواسم الجديدة يحتاجها ما بعدها: أعد تحميل الخرائط
    if (kind === 'sessions' || kind === 'seasons') {
      const fresh = await loadIdMaps(db);
      if (!fresh) return null;
      maps = fresh;
    }
  }
  return results;
}
