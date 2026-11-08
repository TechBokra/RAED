import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { Cells } from '@/lib/content-import/cells';
import { type KindPlan, planKind, type PlannedRow } from '@/lib/content-import/plan';
import { kindById } from '@/lib/content-import/registry';
import type { KindId, Refs } from '@/lib/content-import/spec';

import type { Db, IdMaps } from './content-import';
import { applyPlans } from './content-import-apply';

const IDS: IdMaps = {
  programs: new Map([['all-10-12', { id: 'prog-1', slug: 'all-10-12', ageBand: '10-12' }]]),
  sessions: new Map([
    ['all-10-12#1', { id: 'sess-1', domain: 'social', programSlug: 'all-10-12', position: 1 }],
  ]),
  seasons: new Map([['رمضان', { id: 'season-1', name: 'رمضان' }]]),
};

vi.mock('./content-import', () => ({ loadIdMaps: async () => IDS }));

type Call = { table: string; op: string; payload: unknown; opts?: unknown };

/** عميل وهمي يسجّل الكتابات؛ failWhen(call) تُرجع خطأً لاستدعاءات بعينها. */
function fakeDb(failWhen: (c: Call) => boolean = () => false) {
  const calls: Call[] = [];
  const result = (c: Call) => ({
    error: failWhen(c) ? { code: '23514', message: 'رفض القاعدة لهذا الصف' } : null,
  });
  const db = {
    from: (table: string) => {
      const op = (name: string) => (payload: unknown, opts?: unknown) => {
        const call: Call = { table, op: name, payload, opts };
        calls.push(call);
        const res = result(call);
        // upsert/insert: awaitable مباشرة؛ update: سلسلة eq
        return Object.assign(Promise.resolve(res), { eq: () => Promise.resolve(res) });
      };
      return { upsert: op('upsert'), insert: op('insert'), update: op('update') };
    },
  };
  return { db: db as unknown as Db, calls };
}

const refs: Refs = {
  programs: new Set(['all-10-12']),
  sessions: new Set(['all-10-12#1']),
  seasons: new Set(['رمضان']),
};

function plan(
  kind: KindId,
  columns: string[],
  rows: Cells[],
  existing: Parameters<typeof planKind>[2] = [],
): KindPlan {
  const spec = kindById(kind);
  if (!spec) throw new Error(kind);
  return planKind(
    spec,
    { columns, rows: rows.map((cells, i) => ({ n: i + 2, cells })) },
    existing,
    refs,
  );
}

const row = (p: KindPlan, i = 0): PlannedRow => p.rows[i] as PlannedRow;

describe('تطبيق الاستيراد', () => {
  it('الجلسة المعتمدة يتغير مضمونها: upsert بالمفتاح مع إرجاعها مسودة', async () => {
    const existing = [
      {
        id: 's1',
        reviewed: true,
        value: {
          program: 'all-10-12',
          position: 1,
          domain: 'social',
          title: 'قديم',
          mainGoal: 'هدف قديم',
          subGoals: [],
          coreActivity: null,
          appliedChallenge: null,
        },
      },
    ];
    const p = plan(
      'sessions',
      ['program', 'position', 'domain', 'title', 'mainGoal'],
      [
        {
          program: 'all-10-12',
          position: '1',
          domain: 'اجتماعي',
          title: 'عنوان جديد',
          mainGoal: 'هدف قديم',
        },
      ],
      existing,
    );
    expect(row(p)).toMatchObject({ action: 'update', revert: true });
    const { db, calls } = fakeDb();
    const res = await applyPlans(db, 'user-1', [p], IDS);
    expect(res?.[0]).toMatchObject({ kind: 'sessions', updated: 1, added: 0, failed: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      table: 'program_sessions',
      op: 'upsert',
      opts: { onConflict: 'program_id,position' },
    });
    expect((calls[0]?.payload as Record<string, unknown>[])[0]).toMatchObject({
      program_id: 'prog-1',
      title: 'عنوان جديد',
      status: 'draft',
      approved_by: null,
      approved_at: null,
    });
  });

  it('تحدٍّ جديد: مسودة دائمًا مع created_by، ثم مفتاح الإجابة بنفس المعرّف', async () => {
    const p = plan(
      'challenges',
      ['program', 'position', 'type', 'prompt', 'opt1', 'opt2', 'opt3', 'correct', 'explanation'],
      [
        {
          program: 'all-10-12',
          position: '1',
          type: 'ترتيب خطوات',
          prompt: 'رتّب الخطوات',
          opt1: 'أولًا',
          opt2: 'ثانيًا',
          opt3: 'ثالثًا',
          correct: '',
          explanation: 'شرح',
        },
        {
          program: 'all-10-12',
          position: '1',
          type: 'صح أو خطأ',
          prompt: 'الصدق جميل',
          opt1: '',
          opt2: '',
          opt3: '',
          correct: 'صح',
          explanation: '',
        },
      ],
    );
    const { db, calls } = fakeDb();
    const res = await applyPlans(db, 'user-1', [p], IDS);
    expect(res?.[0]).toMatchObject({ kind: 'challenges', added: 2, failed: [] });
    const items = calls.find((c) => c.table === 'challenge_items')?.payload as Record<
      string,
      unknown
    >[];
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      domain: 'social',
      age_band: '10-12',
      program_session_id: 'sess-1',
      type: 'sequence',
      status: 'draft',
      created_by: 'user-1',
    });
    expect((items[0]?.options as { label: string }[]).map((o) => o.label)).not.toEqual([
      'أولًا',
      'ثانيًا',
      'ثالثًا',
    ]);
    const keys = calls.find((c) => c.table === 'challenge_answer_keys')?.payload as {
      item_id: string;
      correct: unknown;
    }[];
    expect(keys.map((k) => k.item_id)).toEqual(items.map((i) => i.id));
    expect(keys[0]?.correct).toEqual({ order: ['a', 'b', 'c'] });
    expect(keys[1]?.correct).toEqual({ choice: 'a' });
  });

  it('تعديل خفيف (صعوبة/شرح) لتحدٍّ منشور: تحديث مباشر لا يمسّ الخيارات، والشرح يعيده مسودة', async () => {
    const value = {
      id: '11111111-1111-4111-8111-111111111111',
      program: 'all-10-12',
      position: 1,
      type: 'mcq' as const,
      difficulty: 1 as const,
      prompt: 'ماذا تفعل؟',
      options: ['س', 'ص'],
      correct: 0,
      explanation: 'قديم',
    };
    const p = plan(
      'challenges',
      [
        'id',
        'program',
        'position',
        'type',
        'difficulty',
        'prompt',
        'opt1',
        'opt2',
        'correct',
        'explanation',
      ],
      [
        {
          id: '11111111-1111-4111-8111-111111111111',
          program: 'all-10-12',
          position: '1',
          type: 'اختيار من متعدد',
          difficulty: '3',
          prompt: 'ماذا تفعل؟',
          opt1: 'س',
          opt2: 'ص',
          correct: 'أ',
          explanation: 'جديد',
        },
      ],
      [{ id: '11111111-1111-4111-8111-111111111111', value, reviewed: true }],
    );
    expect(row(p)).toMatchObject({ action: 'update', revert: true });
    const { db, calls } = fakeDb();
    await applyPlans(db, 'user-1', [p], IDS);
    expect(calls.map((c) => `${c.table}:${c.op}`)).toEqual([
      'challenge_items:update',
      'challenge_answer_keys:update',
    ]);
    expect(calls[0]?.payload).toEqual({ difficulty: 3, status: 'draft' });
    expect(calls[1]?.payload).toEqual({ explanation: 'جديد' });
  });

  it('المهام: مفتاح (النوع، الجلسة)، والجديد بـcreated_by، والمعدَّل المنشور يعود مسودة', async () => {
    const existing = [
      {
        id: 'm1',
        reviewed: true,
        value: { program: 'all-10-12', position: 1, kind: 'preview', body: 'قديم' },
      },
    ];
    const p = plan(
      'missions',
      ['program', 'position', 'kind', 'body'],
      [
        { program: 'all-10-12', position: '1', kind: 'مهمة', body: 'مهمة جديدة' },
        { program: 'all-10-12', position: '1', kind: 'تمهيد', body: 'تمهيد معدّل' },
      ],
      existing,
    );
    const { db, calls } = fakeDb();
    const res = await applyPlans(db, 'user-1', [p], IDS);
    expect(res?.[0]).toMatchObject({ added: 1, updated: 1 });
    const payloads = calls.map((c) => (c.payload as Record<string, unknown>[])[0]);
    expect(payloads[0]).toMatchObject({ kind: 'mission', created_by: 'user-1' });
    expect(payloads[1]).toMatchObject({ kind: 'preview', status: 'draft' });
    expect(
      calls.every(
        (c) => (c.opts as { onConflict: string }).onConflict === 'kind,program_session_id',
      ),
    ).toBe(true);
  });

  it('الشارة الموسمية تُحلّ بالاسم إلى معرّف الموسم، والجديد موقوف ما لم يُكتب «نعم»', async () => {
    const p = plan(
      'badges',
      ['code', 'name', 'ruleType', 'season', 'count', 'active'],
      [
        {
          code: 'ram_3',
          name: 'نجم رمضان',
          ruleType: 'إتمام أنشطة خلال موسم',
          season: 'رمضان',
          count: '3',
          active: '',
        },
        {
          code: 'streak_4',
          name: 'مثابر',
          ruleType: 'سلسلة إجابات صحيحة متتالية',
          season: '',
          count: '4',
          active: 'نعم',
        },
      ],
    );
    const { db, calls } = fakeDb();
    await applyPlans(db, 'user-1', [p], IDS);
    const payload = calls[0]?.payload as Record<string, unknown>[];
    expect(payload[0]).toMatchObject({
      code: 'ram_3',
      rule: { type: 'season_activities', season: 'season-1', count: 3 },
      is_active: false,
    });
    expect(payload[1]).toMatchObject({
      code: 'streak_4',
      rule: { type: 'correct_streak', count: 4 },
      is_active: true,
    });
    expect(calls[0]?.opts).toEqual({ onConflict: 'code' });
  });

  it('سؤال شائع بلا رابط يُولَّد له رابط، والورشة المنشورة تُرسل status=published', async () => {
    const faq = plan(
      'faq',
      ['category', 'question', 'answer', 'active'],
      [{ category: 'عام', question: 'سؤال جديد؟', answer: 'جواب جديد.', active: '' }],
    );
    const off = plan(
      'offerings',
      ['slug', 'kind', 'title', 'ageMin', 'ageMax', 'goal', 'active'],
      [
        {
          slug: 'new-workshop',
          kind: 'ورشة',
          title: 'ورشة جديدة',
          ageMin: '8',
          ageMax: '12',
          goal: 'هدف',
          active: 'نعم',
        },
      ],
    );
    const { db, calls } = fakeDb();
    await applyPlans(db, 'user-1', [faq, off], IDS);
    const faqRow = (
      calls.find((c) => c.table === 'faq_items')?.payload as Record<string, unknown>[]
    )[0];
    expect(faqRow).toMatchObject({ is_published: false });
    expect(String(faqRow?.slug)).toMatch(/^q-[a-f0-9]{10}$/);
    expect(
      (calls.find((c) => c.table === 'offerings')?.payload as Record<string, unknown>[])[0],
    ).toMatchObject({ slug: 'new-workshop', status: 'published', age_min: 8 });
  });

  it('فشل دفعة يُعزل صفًّا صفًّا: الصحيح يُكتب والمعيب يُسجَّل بسببه', async () => {
    const p = plan(
      'phrases',
      ['id', 'context', 'band', 'body', 'active'],
      [
        { id: '', context: 'ترحيب', band: '', body: 'عبارة سليمة', active: '' },
        { id: '', context: 'ترحيب', band: '', body: 'عبارة معيبة', active: '' },
      ],
    );
    const { db, calls } = fakeDb((c) =>
      (c.payload as { body: string }[]).some((x) => x.body === 'عبارة معيبة'),
    );
    const res = await applyPlans(db, 'user-1', [p], IDS);
    expect(res?.[0]?.added).toBe(1);
    expect(res?.[0]?.failed).toEqual([
      { n: 3, label: 'عبارة معيبة', message: 'رفض القاعدة لهذا الصف' },
    ]);
    // دفعة فاشلة ثم محاولتان فرديتان
    expect(calls).toHaveLength(3);
  });

  it('الترتيب: الجلسات والمواسم قبل ما يعتمد عليها', async () => {
    const sessions = plan(
      'sessions',
      ['program', 'position', 'domain', 'title', 'mainGoal'],
      [
        {
          program: 'all-10-12',
          position: '1',
          domain: 'اجتماعي',
          title: 'جلسة',
          mainGoal: 'هدف الجلسة',
        },
      ],
    );
    const missions = plan(
      'missions',
      ['program', 'position', 'kind', 'body'],
      [{ program: 'all-10-12', position: '1', kind: 'مهمة', body: 'نص المهمة' }],
    );
    const { db, calls } = fakeDb();
    await applyPlans(db, 'user-1', [missions, sessions], IDS);
    expect(calls.map((c) => c.table)).toEqual(['program_sessions', 'engagement_items']);
  });
});
