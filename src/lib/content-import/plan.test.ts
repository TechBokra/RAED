import { describe, expect, it } from 'vitest';

import type { Cells } from './cells';
import type { ChallengeValue, MissionValue } from './kinds/curriculum';
import type { PhraseValue } from './kinds/engagement';
import { type ExistingRow, planKind } from './plan';
import { kindById } from './registry';
import type { Refs } from './spec';

const refs: Refs = {
  programs: new Set(['all-10-12']),
  sessions: new Set(['all-10-12#1', 'all-10-12#2']),
  seasons: new Set(),
};

const spec = (id: string) => {
  const k = kindById(id);
  if (!k) throw new Error(id);
  return k;
};

const challenge = (over: Partial<ChallengeValue> = {}): ChallengeValue => ({
  id: '11111111-1111-4111-8111-111111111111',
  program: 'all-10-12',
  position: 1,
  type: 'mcq',
  difficulty: 1,
  prompt: 'ماذا تفعل؟',
  options: ['س', 'ص', 'ع'],
  correct: 0,
  explanation: 'شرح',
  ...over,
});

const existingChallenge = (
  over: Partial<ExistingRow> = {},
  v: Partial<ChallengeValue> = {},
): ExistingRow => ({
  id: '11111111-1111-4111-8111-111111111111',
  value: challenge(v),
  reviewed: true,
  ...over,
});

const row = (n: number, cells: Cells) => ({ n, cells });
const challengeCells = (over: Cells = {}): Cells => ({
  ...spec('challenges').toCells(challenge()),
  ...over,
});
const COLS = spec('challenges')
  .columns.filter((c) => !c.info)
  .map((c) => c.key);

describe('مخطِّط الاستيراد', () => {
  it('جديد / دون تغيير / تعديل / مرفوض في ملف واحد', () => {
    const plan = planKind(
      spec('challenges'),
      {
        columns: COLS,
        rows: [
          row(2, challengeCells()), // نفسه
          row(
            3,
            challengeCells({ id: '44444444-4444-4444-8444-444444444444', prompt: 'سؤال معدَّل؟' }),
          ), // تعديل
          row(4, challengeCells({ id: '', prompt: 'سؤال جديد تمامًا؟' })), // جديد
          row(5, challengeCells({ id: '', prompt: '', position: '9' })), // مرفوض
        ],
      },
      [
        existingChallenge(),
        existingChallenge(
          { id: '44444444-4444-4444-8444-444444444444' },
          { id: '44444444-4444-4444-8444-444444444444', prompt: 'سؤال قديم؟' },
        ),
      ],
      refs,
    );
    expect(plan.rows.map((r) => r.action)).toEqual(['same', 'update', 'add', 'reject']);
    expect(plan.totals).toMatchObject({ same: 1, update: 1, add: 1, reject: 1 });
    expect(plan.fieldChanges).toEqual([{ column: 'نص التحدي', count: 1 }]);
    expect(plan.samples[0]?.changes[0]).toMatchObject({
      column: 'نص التحدي',
      after: 'سؤال معدَّل؟',
    });
  });

  it('إعادة رفع صف بلا معرّف لا تكرّره: يطابق بالجلسة ونص التحدي', () => {
    const plan = planKind(
      spec('challenges'),
      { columns: COLS, rows: [row(2, challengeCells({ id: '' }))] },
      [existingChallenge()],
      refs,
    );
    expect(plan.rows[0]?.action).toBe('same');
    expect(plan.rows[0]?.existingId).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('معرّف غير موجود يُرفض (لا يُنشأ بصمت)', () => {
    const plan = planKind(
      spec('challenges'),
      {
        columns: COLS,
        rows: [row(2, challengeCells({ id: '22222222-2222-4222-8222-222222222222' }))],
      },
      [existingChallenge()],
      refs,
    );
    expect(plan.rows[0]?.action).toBe('reject');
    expect(plan.rows[0]?.errors[0]?.column).toBe('المعرّف');
  });

  it('تغيير المضمون في مادة مراجَعة يعيدها مسودة، وتغيير الصعوبة وحده لا يعيدها', () => {
    const text = planKind(
      spec('challenges'),
      { columns: COLS, rows: [row(2, challengeCells({ explanation: 'شرح جديد' }))] },
      [existingChallenge()],
      refs,
    );
    expect(text.rows[0]).toMatchObject({ action: 'update', revert: true });
    expect(text.totals.revert).toBe(1);
    const diff = planKind(
      spec('challenges'),
      { columns: COLS, rows: [row(2, challengeCells({ difficulty: '3' }))] },
      [existingChallenge()],
      refs,
    );
    expect(diff.rows[0]).toMatchObject({ action: 'update', revert: false });
    const draft = planKind(
      spec('challenges'),
      { columns: COLS, rows: [row(2, challengeCells({ explanation: 'شرح جديد' }))] },
      [existingChallenge({ reviewed: false })],
      refs,
    );
    expect(draft.rows[0]?.revert).toBe(false);
  });

  it('تحدٍّ مُسنَد: تغيير نصه مرفوض، وتغيير صعوبته مسموح', () => {
    const locked = {
      columns: ['prompt', 'type', 'opt1', 'opt2', 'opt3', 'correct'],
      reason: 'أُسند لأطفال',
    };
    const plan = planKind(
      spec('challenges'),
      {
        columns: COLS,
        rows: [
          row(2, challengeCells({ prompt: 'جديد؟' })),
          row(3, challengeCells({ difficulty: '2' })),
        ],
      },
      [existingChallenge({ locked })],
      refs,
    );
    expect(plan.rows[0]).toMatchObject({ action: 'reject' });
    expect(plan.rows[0]?.errors[0]?.message).toBe('أُسند لأطفال');
    // الصف الثاني نفس المعرّف ⇒ مكرر في الملف
    expect(plan.rows[1]?.action).toBe('reject');
  });

  it('عمود اختياري غائب يُبقي القيمة الحالية، والمعرّف الفارغ لا يُعدّ تغييرًا', () => {
    const cols = COLS.filter((c) => c !== 'explanation' && c !== 'id');
    const plan = planKind(
      spec('challenges'),
      { columns: cols, rows: [row(2, challengeCells({ difficulty: '2' }))] },
      [existingChallenge()],
      refs,
    );
    expect(plan.rows[0]).toMatchObject({ action: 'update', changed: ['difficulty'] });
    expect((plan.rows[0]?.value as ChallengeValue).explanation).toBe('شرح');
  });

  it('عمود مطلوب ناقص يمنع الورقة كلها بخطأ واضح', () => {
    const plan = planKind(
      spec('challenges'),
      { columns: ['program'], rows: [row(2, { program: 'x' })] },
      [],
      refs,
    );
    expect(plan.sheetErrors[0]).toContain('أعمدة مطلوبة ناقصة');
    expect(plan.rows).toEqual([]);
  });

  it('مرجع غير موجود (جلسة/برنامج) يُرفض، والمكرر في الملف يُرفض', () => {
    const plan = planKind(
      spec('challenges'),
      {
        columns: COLS,
        rows: [
          row(2, challengeCells({ id: '', position: '7' })),
          row(3, challengeCells({ id: '', prompt: 'سؤال مكرر؟' })),
          row(4, challengeCells({ id: '', prompt: 'سؤال مكرر؟' })),
        ],
      },
      [],
      refs,
    );
    expect(plan.rows.map((r) => r.action)).toEqual(['reject', 'add', 'reject']);
    expect(plan.rows[2]?.errors[0]?.message).toContain('مكرَّر');
  });

  it('الجلسات والمهام الواردة في الملف نفسه مراجع صالحة لما يعتمد عليها (يهيئها المستدعي)', () => {
    const withNew: Refs = { ...refs, sessions: new Set([...refs.sessions, 'all-10-12#40']) };
    const ok = planKind(
      spec('missions'),
      {
        columns: ['program', 'position', 'kind', 'body'],
        rows: [row(2, { program: 'all-10-12', position: '40', kind: 'مهمة', body: 'جرّب اليوم' })],
      },
      [],
      withNew,
    );
    expect(ok.rows[0]?.action).toBe('add');
    const no = planKind(
      spec('missions'),
      {
        columns: ['program', 'position', 'kind', 'body'],
        rows: [row(2, { program: 'all-10-12', position: '40', kind: 'مهمة', body: 'جرّب اليوم' })],
      },
      [],
      refs,
    );
    expect(no.rows[0]?.action).toBe('reject');
  });

  it('التفعيل: الجديد يدخل موقوفًا إلا بـ«نعم»، والفارغ يُبقي الموجود، والتغيير يُحصى', () => {
    const cols = ['id', 'context', 'band', 'body', 'active'];
    const existing: ExistingRow = {
      id: '33333333-3333-4333-8333-333333333333',
      reviewed: false,
      value: {
        id: '33333333-3333-4333-8333-333333333333',
        context: 'welcome',
        band: '10-12',
        body: 'أهلًا بك',
        active: true,
      } satisfies PhraseValue,
    };
    const plan = planKind(
      spec('phrases'),
      {
        columns: cols,
        rows: [
          row(2, { id: '', context: 'ترحيب', band: '10-12', body: 'أهلًا بك', active: '' }), // نفسه، التفعيل يبقى
          row(3, { id: '', context: 'ترحيب', band: '10-12', body: 'عبارة جديدة', active: 'نعم' }),
          row(4, { id: '', context: 'يوم راحة', band: '', body: 'استرح اليوم', active: '' }),
          row(5, { id: '', context: 'ترحيب', band: '10-12', body: 'أهلًا بك!', active: 'لا' }),
        ],
      },
      [existing],
      refs,
    );
    expect(plan.rows.map((r) => r.action)).toEqual(['same', 'add', 'add', 'add']);
    expect(plan.rows[1]?.activation).toBe('on');
    expect(plan.rows[2]?.activation).toBeNull();
    expect(plan.totals.activate).toBe(1);
  });

  it('إيقاف موجود يُحصى كإيقاف', () => {
    const existing: ExistingRow = {
      id: 'a',
      reviewed: false,
      value: {
        id: '33333333-3333-4333-8333-333333333333',
        context: 'welcome',
        band: null,
        body: 'أهلًا بك',
        active: true,
      } satisfies PhraseValue,
    };
    const plan = planKind(
      spec('phrases'),
      {
        columns: ['id', 'context', 'band', 'body', 'active'],
        rows: [
          row(2, {
            id: '33333333-3333-4333-8333-333333333333',
            context: 'ترحيب',
            band: '',
            body: 'أهلًا بك',
            active: 'لا',
          }),
        ],
      },
      [existing],
      refs,
    );
    expect(plan.rows[0]).toMatchObject({ action: 'update', activation: 'off' });
    expect(plan.totals.deactivate).toBe(1);
  });

  it('مهمة منشورة يتغير نصها ترجع مسودة', () => {
    const existing: ExistingRow = {
      id: 'm1',
      reviewed: true,
      value: {
        program: 'all-10-12',
        position: 1,
        kind: 'mission',
        body: 'نص قديم',
      } satisfies MissionValue,
    };
    const plan = planKind(
      spec('missions'),
      {
        columns: ['program', 'position', 'kind', 'body'],
        rows: [row(2, { program: 'all-10-12', position: '1', kind: 'مهمة', body: 'نص جديد' })],
      },
      [existing],
      refs,
    );
    expect(plan.rows[0]).toMatchObject({ action: 'update', revert: true });
  });
});
