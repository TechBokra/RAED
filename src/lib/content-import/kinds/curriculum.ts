import {
  type Cells,
  cleanText,
  DOMAIN_AR,
  type DomainId,
  fromLines,
  normalizeForKey,
  parseEnum,
  parseIntCell,
  toLines,
} from '../cells';
import { defineKind, infoColumn, type Refs } from '../spec';
import { cols, RowReader } from './helpers';

// ───────────────────────── الجلسات (المنهج) ─────────────────────────

const S = cols({
  program: {
    key: 'program',
    label: 'البرنامج',
    required: true,
    help: 'رمز البرنامج كما في صفحة المنهج، مثل all-10-12',
    example: 'all-10-12',
    width: 18,
  },
  position: {
    key: 'position',
    label: 'رقم الجلسة',
    required: true,
    help: 'ترتيب الجلسة في البرنامج (1 فأكثر). جلسة بهذا الرقم موجودة = تعديل، وإلا = جلسة جديدة',
    example: '5',
    width: 10,
  },
  domain: {
    key: 'domain',
    label: 'المحور',
    required: true,
    help: 'محور الجلسة',
    values: Object.values(DOMAIN_AR),
    example: 'اجتماعي',
    width: 12,
  },
  title: {
    key: 'title',
    label: 'العنوان',
    required: true,
    help: 'عنوان الجلسة (حتى 200 حرف)',
    example: 'أصغي لأفهم',
    width: 30,
  },
  mainGoal: {
    key: 'mainGoal',
    label: 'الهدف الرئيسي',
    required: true,
    help: 'هدف الجلسة (حتى 1000 حرف)',
    width: 45,
  },
  subGoals: {
    key: 'subGoals',
    label: 'الأهداف الفرعية',
    help: 'هدف في كل سطر داخل الخلية (Alt+Enter)',
    width: 45,
  },
  coreActivity: {
    key: 'coreActivity',
    label: 'النشاط الأساسي',
    help: 'وصف نشاط الجلسة (حتى 2000 حرف)',
    width: 45,
  },
  appliedChallenge: {
    key: 'appliedChallenge',
    label: 'التحدي التطبيقي',
    help: 'مهمة التطبيق بين الجلسات كما تظهر للأسرة (حتى 1000 حرف)',
    width: 45,
  },
  status: infoColumn('حالة الاعتماد (للاطلاع)'),
});

export type SessionValue = {
  program: string;
  position: number;
  domain: DomainId;
  title: string;
  mainGoal: string;
  subGoals: string[];
  coreActivity: string | null;
  appliedChallenge: string | null;
};

export const sessionsKind = defineKind<SessionValue>({
  id: 'sessions',
  sheet: 'الجلسات',
  title: 'جلسات المنهج',
  appearsIn: 'صفحة المنهج، وجلسات الأطفال، وتحدي التطبيق في رحلة الأسبوع',
  columns: Object.values(S),
  gated: true,
  reviewColumns: ['domain', 'title', 'mainGoal', 'subGoals', 'coreActivity', 'appliedChallenge'],
  parse(cells) {
    const r = new RowReader(cells);
    const program = cleanText(r.raw(S.program)).toLowerCase();
    if (!/^[a-z0-9-]{2,60}$/.test(program)) r.fail(S.program, 'رمز البرنامج غير صالح');
    const position = r.requireValue(
      S.position,
      r.use(S.position, parseIntCell(r.raw(S.position), 1, 999, 'رقم الجلسة')),
    );
    const domain = r.requireValue(
      S.domain,
      r.use(S.domain, parseEnum<DomainId>(r.raw(S.domain), DOMAIN_AR, 'المحور')),
    );
    const title = r.text(S.title, 1, 200);
    const mainGoal = r.text(S.mainGoal, 3, 1000);
    const subGoals = toLines(r.raw(S.subGoals));
    if (subGoals.length > 20 || subGoals.some((g) => g.length > 500)) {
      r.fail(S.subGoals, 'حتى 20 هدفًا فرعيًا وكل هدف حتى 500 حرف');
    }
    const coreActivity = r.optionalText(S.coreActivity, 2000);
    const appliedChallenge = r.optionalText(S.appliedChallenge, 1000);
    if (r.errors.length > 0 || position === null || domain === null)
      return { ok: false, errors: r.errors };
    return {
      ok: true,
      value: {
        program,
        position,
        domain,
        title,
        mainGoal,
        subGoals,
        coreActivity,
        appliedChallenge,
      },
    };
  },
  keys: (v) => [`s:${v.program}#${v.position}`],
  toCells: (v): Cells => ({
    program: v.program,
    position: String(v.position),
    domain: DOMAIN_AR[v.domain],
    title: v.title,
    mainGoal: v.mainGoal,
    subGoals: fromLines(v.subGoals),
    coreActivity: v.coreActivity ?? '',
    appliedChallenge: v.appliedChallenge ?? '',
  }),
  label: (v) => `${v.program} · جلسة ${v.position}`,
  checkRefs: (v, refs: Refs) =>
    refs.programs.has(v.program)
      ? []
      : [{ column: S.program.label, message: 'برنامج غير موجود في المنصة' }],
});

// ───────────────────────── التحديات اليومية ─────────────────────────

const CHALLENGE_TYPE_AR = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أو خطأ',
  situation: 'موقف',
  fill_blank: 'أكمل الفراغ',
  sequence: 'ترتيب خطوات',
} as const;
export type ChallengeTypeId = keyof typeof CHALLENGE_TYPE_AR;

const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'] as const;
const LETTER_KEYS = ['ا', 'ب', 'ج', 'د', 'ه', 'و'];
const LATIN = ['a', 'b', 'c', 'd', 'e', 'f'];

const optCol = (i: number) => ({
  key: `opt${i + 1}`,
  label: `الخيار ${LETTERS[i]}`,
  help:
    i === 0
      ? 'نص الخيار. في «ترتيب خطوات» اكتب الخطوات في الأعمدة بالترتيب الصحيح وسيخلطها التطبيق للطفل. «صح أو خطأ» لا تحتاج خيارات'
      : 'نص الخيار (اتركه فارغًا إن لم يلزم). من 2 إلى 6 خيارات',
  width: 22,
});

const C = cols({
  id: {
    blankKeeps: true,
    key: 'id',
    label: 'المعرّف',
    help: 'يظهر في الملف المنزَّل. اتركه فارغًا للتحدي الجديد، ولا تغيّره للتعديل',
    width: 12,
  },
  program: {
    key: 'program',
    label: 'البرنامج',
    required: true,
    help: 'رمز البرنامج، مثل all-10-12',
    example: 'all-10-12',
    width: 16,
  },
  position: {
    key: 'position',
    label: 'رقم الجلسة',
    required: true,
    help: 'الجلسة التي يعزز التحدي هدفها',
    example: '5',
    width: 10,
  },
  type: {
    key: 'type',
    label: 'النوع',
    required: true,
    help: 'نوع التحدي',
    values: Object.values(CHALLENGE_TYPE_AR),
    example: 'اختيار من متعدد',
    width: 16,
  },
  difficulty: {
    key: 'difficulty',
    label: 'الصعوبة',
    help: '1 سهل، 2 متوسط، 3 صعب (الافتراضي 1)',
    values: ['1', '2', '3'],
    example: '2',
    width: 9,
  },
  prompt: {
    key: 'prompt',
    label: 'نص التحدي',
    required: true,
    help: 'السؤال أو الموقف (3 إلى 1000 حرف). في «أكمل الفراغ» ضع ____ مكان الفراغ',
    width: 50,
  },
  opt1: optCol(0),
  opt2: optCol(1),
  opt3: optCol(2),
  opt4: optCol(3),
  opt5: optCol(4),
  opt6: optCol(5),
  correct: {
    key: 'correct',
    label: 'الإجابة الصحيحة',
    help: 'حرف الخيار الصحيح (أ ب ج د هـ و)، أو «صح»/«خطأ» لتحدي صح وخطأ. اتركها فارغة في الترتيب',
    values: [...LETTERS, 'صح', 'خطأ'],
    example: 'ب',
    width: 12,
  },
  explanation: {
    key: 'explanation',
    label: 'الشرح',
    help: 'يظهر للطفل بعد الإجابة (حتى 1000 حرف)',
    width: 45,
  },
  status: infoColumn('حالة النشر (للاطلاع)'),
});

const OPT_KEYS = ['opt1', 'opt2', 'opt3', 'opt4', 'opt5', 'opt6'] as const;

export type ChallengeValue = {
  id?: string;
  program: string;
  position: number;
  type: ChallengeTypeId;
  difficulty: 1 | 2 | 3;
  prompt: string;
  /** نصوص الخيارات؛ في الترتيب بالترتيب الصحيح، وفي صح/خطأ ['صح','خطأ']. */
  options: string[];
  /** فهرس الإجابة الصحيحة (null في الترتيب). */
  correct: number | null;
  explanation: string | null;
};

function letterIndex(raw: string): number {
  const s = normalizeForKey(raw);
  const i = LETTER_KEYS.indexOf(s);
  return i >= 0 ? i : LATIN.indexOf(s);
}

export const challengesKind = defineKind<ChallengeValue>({
  id: 'challenges',
  sheet: 'التحديات',
  title: 'التحديات اليومية',
  appearsIn: 'التحدي اليومي في رحلة الأسبوع (الطفل)، ومراجعة الجلسة السابقة',
  columns: Object.values(C),
  gated: true,
  reviewColumns: ['type', 'prompt', ...OPT_KEYS, 'correct', 'explanation'],
  parse(cells) {
    const r = new RowReader(cells);
    const idRaw = cleanText(r.raw(C.id));
    if (
      idRaw !== '' &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idRaw)
    ) {
      r.fail(C.id, 'معرّف غير صالح (اتركه فارغًا للجديد)');
    }
    const program = cleanText(r.raw(C.program)).toLowerCase();
    if (!/^[a-z0-9-]{2,60}$/.test(program)) r.fail(C.program, 'رمز البرنامج غير صالح');
    const position = r.requireValue(
      C.position,
      r.use(C.position, parseIntCell(r.raw(C.position), 1, 999, 'رقم الجلسة')),
    );
    const type = r.requireValue(
      C.type,
      r.use(C.type, parseEnum<ChallengeTypeId>(r.raw(C.type), CHALLENGE_TYPE_AR, 'النوع')),
    );
    const difficulty = (r.use(C.difficulty, parseIntCell(r.raw(C.difficulty), 1, 3, 'الصعوبة')) ??
      1) as 1 | 2 | 3;
    const prompt = r.text(C.prompt, 3, 1000);
    const explanation = r.optionalText(C.explanation, 1000);

    const given = OPT_KEYS.map((k) => cleanText(cells[k] ?? ''));
    const lastFilled = given.reduce((acc, v, i) => (v === '' ? acc : i), -1);
    const options = given.slice(0, lastFilled + 1);
    if (options.some((o) => o === ''))
      r.fail(C.opt1, 'لا تترك فراغًا بين الخيارات: املأ الأعمدة بالتتابع');
    if (options.some((o) => o.length > 200)) r.fail(C.opt1, 'الخيار حتى 200 حرف');
    if (new Set(options.map(normalizeForKey)).size !== options.length)
      r.fail(C.opt1, 'خياران متطابقان');

    let finalOptions = options;
    let correct: number | null = null;
    const correctRaw = cleanText(r.raw(C.correct));
    if (type === 'true_false') {
      if (options.length > 0)
        r.fail(C.opt1, 'تحدي صح وخطأ لا يحتاج خيارات: اترك أعمدة الخيارات فارغة');
      finalOptions = ['صح', 'خطأ'];
      const k = normalizeForKey(correctRaw);
      if (k === 'صح') correct = 0;
      else if (k === 'خطا') correct = 1;
      else r.fail(C.correct, 'اكتب «صح» أو «خطأ»');
    } else if (type === 'sequence') {
      if (options.length < 2) r.fail(C.opt1, 'الترتيب يحتاج خطوتين على الأقل');
      if (correctRaw !== '') r.fail(C.correct, 'اتركها فارغة: الترتيب الصحيح هو ترتيب الأعمدة');
    } else if (type !== null) {
      if (options.length < 2) r.fail(C.opt1, 'اكتب خيارين على الأقل');
      const i = letterIndex(correctRaw);
      if (correctRaw === '') r.fail(C.correct, 'مطلوبة');
      else if (i < 0 || i >= options.length) r.fail(C.correct, 'حرف لا يطابق خيارًا مكتوبًا');
      else correct = i;
    }
    if (r.errors.length > 0 || position === null || type === null)
      return { ok: false, errors: r.errors };
    return {
      ok: true,
      value: {
        ...(idRaw ? { id: idRaw.toLowerCase() } : {}),
        program,
        position,
        type,
        difficulty,
        prompt,
        options: finalOptions,
        correct,
        explanation,
      },
    };
  },
  keys: (v) => [
    ...(v.id ? [`id:${v.id}`] : []),
    `c:${v.program}#${v.position}#${normalizeForKey(v.prompt)}`,
  ],
  idOf: (v) => v.id,
  toCells: (v): Cells => {
    const cells: Cells = {
      id: v.id ?? '',
      program: v.program,
      position: String(v.position),
      type: CHALLENGE_TYPE_AR[v.type],
      difficulty: String(v.difficulty),
      prompt: v.prompt,
      correct: '',
      explanation: v.explanation ?? '',
    };
    OPT_KEYS.forEach((k, i) => {
      cells[k] = v.type === 'true_false' ? '' : (v.options[i] ?? '');
    });
    if (v.type === 'true_false') cells.correct = v.correct === 1 ? 'خطأ' : 'صح';
    else if (v.type !== 'sequence' && v.correct !== null) cells.correct = LETTERS[v.correct] ?? '';
    return cells;
  },
  label: (v) => `${v.program} · جلسة ${v.position} · ${v.prompt.slice(0, 40)}`,
  checkRefs: (v, refs: Refs) =>
    refs.sessions.has(`${v.program}#${v.position}`)
      ? []
      : [{ column: C.position.label, message: 'لا توجد جلسة بهذا الرقم في البرنامج' }],
});

const OPTION_IDS = ['a', 'b', 'c', 'd', 'e', 'f'];

/**
 * الصيغة المخزَّنة في القاعدة: خيارات بمعرّفات a..f ومفتاح الإجابة.
 * الترتيب: تُخزَّن الخيارات مدوَّرة خطوة كي لا يرى الطفل الترتيب الصحيح جاهزًا.
 */
export function encodeChallenge(v: Pick<ChallengeValue, 'type' | 'options' | 'correct'>): {
  options: { id: string; label: string }[];
  correct: { choice: string } | { order: string[] };
} {
  const all = v.options.map((label, i) => ({ id: OPTION_IDS[i] ?? `x${i}`, label }));
  if (v.type === 'sequence') {
    const order = all.map((o) => o.id);
    const stored = [...all.slice(1), ...all.slice(0, 1)];
    return { options: stored, correct: { order } };
  }
  return { options: all, correct: { choice: OPTION_IDS[v.correct ?? 0] ?? 'a' } };
}

/** عكس `encodeChallenge`: يقرأ صفًّا من القاعدة إلى القيمة المعيارية (null إن كانت البنية غير مدعومة). */
export function decodeChallenge(row: {
  id: string;
  program: string;
  position: number;
  type: ChallengeTypeId;
  difficulty: number;
  prompt: string;
  options: unknown;
  correct: unknown;
  explanation: string | null;
}): ChallengeValue | null {
  if (!Array.isArray(row.options)) return null;
  const opts: { id: string; label: string }[] = [];
  for (const o of row.options) {
    if (typeof o !== 'object' || o === null) return null;
    const rec = o as { id?: unknown; label?: unknown; text?: unknown };
    const label =
      typeof rec.label === 'string' ? rec.label : typeof rec.text === 'string' ? rec.text : null;
    if (typeof rec.id !== 'string' || label === null) return null;
    opts.push({ id: rec.id, label });
  }
  const key = (typeof row.correct === 'object' && row.correct !== null ? row.correct : {}) as {
    choice?: unknown;
    order?: unknown;
  };
  let options = opts.map((o) => o.label);
  let correct: number | null = null;
  if (row.type === 'sequence') {
    if (!Array.isArray(key.order)) return null;
    const byId = new Map(opts.map((o) => [o.id, o.label]));
    const ordered = key.order.map((id) => (typeof id === 'string' ? byId.get(id) : undefined));
    if (ordered.some((l) => l === undefined)) return null;
    options = ordered as string[];
  } else {
    const i = opts.findIndex((o) => o.id === key.choice);
    if (i < 0) return null;
    correct = i;
  }
  const d = Math.min(3, Math.max(1, row.difficulty)) as 1 | 2 | 3;
  return {
    id: row.id,
    program: row.program,
    position: row.position,
    type: row.type,
    difficulty: d,
    prompt: row.prompt,
    options,
    correct,
    explanation: row.explanation,
  };
}

// ───────────────────────── مهام التطبيق والتمهيد ─────────────────────────

const MISSION_KIND_AR = { mission: 'مهمة', preview: 'تمهيد' } as const;
export type MissionKindId = keyof typeof MISSION_KIND_AR;

const M = cols({
  program: {
    key: 'program',
    label: 'البرنامج',
    required: true,
    help: 'رمز البرنامج، مثل all-10-12',
    example: 'all-10-12',
    width: 16,
  },
  position: {
    key: 'position',
    label: 'رقم الجلسة',
    required: true,
    help: 'الجلسة التي تخصها المهمة',
    example: '5',
    width: 10,
  },
  kind: {
    key: 'kind',
    label: 'النوع',
    required: true,
    help: '«مهمة» نص تطبيق ما بعد الجلسة، و«تمهيد» نص التمهيد للجلسة القادمة',
    values: Object.values(MISSION_KIND_AR),
    example: 'مهمة',
    width: 10,
  },
  body: {
    key: 'body',
    label: 'النص',
    required: true,
    help: 'بصوت يخاطب الطفل، من 3 إلى 600 حرف. يحل محل نص المنهج عند نشره',
    width: 60,
  },
  status: infoColumn('حالة النشر (للاطلاع)'),
});

export type MissionValue = {
  program: string;
  position: number;
  kind: MissionKindId;
  body: string;
};

export const missionsKind = defineKind<MissionValue>({
  id: 'missions',
  sheet: 'مهام التطبيق',
  title: 'نصوص المهام والتمهيد',
  appearsIn: 'مهمة التطبيق وتمهيد الجلسة القادمة في رحلة الأسبوع (الطفل والأسرة)',
  columns: Object.values(M),
  gated: true,
  reviewColumns: ['body'],
  parse(cells) {
    const r = new RowReader(cells);
    const program = cleanText(r.raw(M.program)).toLowerCase();
    if (!/^[a-z0-9-]{2,60}$/.test(program)) r.fail(M.program, 'رمز البرنامج غير صالح');
    const position = r.requireValue(
      M.position,
      r.use(M.position, parseIntCell(r.raw(M.position), 1, 999, 'رقم الجلسة')),
    );
    const kind = r.requireValue(
      M.kind,
      r.use(M.kind, parseEnum<MissionKindId>(r.raw(M.kind), MISSION_KIND_AR, 'النوع')),
    );
    const body = r.text(M.body, 3, 600);
    if (r.errors.length > 0 || position === null || kind === null)
      return { ok: false, errors: r.errors };
    return { ok: true, value: { program, position, kind, body } };
  },
  keys: (v) => [`m:${v.program}#${v.position}#${v.kind}`],
  toCells: (v): Cells => ({
    program: v.program,
    position: String(v.position),
    kind: MISSION_KIND_AR[v.kind],
    body: v.body,
  }),
  label: (v) => `${v.program} · جلسة ${v.position} · ${MISSION_KIND_AR[v.kind]}`,
  checkRefs: (v, refs: Refs) =>
    refs.sessions.has(`${v.program}#${v.position}`)
      ? []
      : [{ column: M.position.label, message: 'لا توجد جلسة بهذا الرقم في البرنامج' }],
});
