import type { Band } from './cells';
import type { ChallengeTypeId, ChallengeValue, SessionValue } from './kinds/curriculum';

/**
 * خطة التأليف: كم تحديًا إضافيًا (احتياطيًا) تحتاجه كل جلسة بعد التحديات الأربعة الأساسية؟
 * الأهداف قابلة للتعديل هنا في مكان واحد؛ الخطة تُحسب حيّة من المحتوى الموجود (الناقص = الهدف − الموجود).
 * القصد: أنواع لا يملكها المخزون (الترتيب)، وسلّم صعوبة يصل إلى 3 في الفئات الأكبر.
 */
export type AuthoringTarget = { type: ChallengeTypeId; difficulty: 1 | 2 | 3; perSession: number };

const AUTHORING_TARGETS: Readonly<Record<Band, readonly AuthoringTarget[]>> = {
  '6-9': [
    { type: 'sequence', difficulty: 1, perSession: 1 },
    { type: 'mcq', difficulty: 2, perSession: 1 },
  ],
  '10-12': [
    { type: 'sequence', difficulty: 2, perSession: 1 },
    { type: 'situation', difficulty: 3, perSession: 1 },
  ],
  '13-15': [
    { type: 'sequence', difficulty: 2, perSession: 1 },
    { type: 'situation', difficulty: 3, perSession: 1 },
  ],
  '16-18': [
    { type: 'sequence', difficulty: 3, perSession: 1 },
    { type: 'situation', difficulty: 3, perSession: 1 },
  ],
};

export const TYPE_AR: Readonly<Record<ChallengeTypeId, string>> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أو خطأ',
  situation: 'موقف',
  fill_blank: 'أكمل الفراغ',
  sequence: 'ترتيب خطوات',
};

export type AuthoringRow = {
  band: Band;
  program: string;
  position: number;
  domainLabel: string;
  title: string;
  type: ChallengeTypeId;
  difficulty: 1 | 2 | 3;
  target: number;
  existing: number;
  missing: number;
};

export type AuthoringSummaryRow = {
  band: Band;
  type: ChallengeTypeId;
  difficulty: 1 | 2 | 3;
  target: number;
  existing: number;
  missing: number;
};

const DOMAIN_LABEL: Record<SessionValue['domain'], string> = {
  psychological: 'نفسي',
  social: 'اجتماعي',
  religious: 'ديني',
  health: 'صحي',
  personal: 'شخصي',
};

/** نطاق عمر البرنامج من رمزه (…-6-9 / …-10-12): يُستخرج من آخر رقمين. */
export function bandOfProgram(slug: string): Band | null {
  const m = /(\d{1,2})-(\d{1,2})$/.exec(slug);
  const b = m ? `${m[1]}-${m[2]}` : '';
  return b === '6-9' || b === '10-12' || b === '13-15' || b === '16-18' ? b : null;
}

/**
 * الخطة لكل (جلسة × هدف). `bandOf` يحل نطاق البرنامج (الاحتياط: من رمزه).
 * الجلسات التي لا يُعرف نطاق برنامجها تُتجاهل.
 */
export function planAuthoring(
  sessions: readonly SessionValue[],
  challenges: readonly ChallengeValue[],
  bandOf: (program: string) => Band | null = bandOfProgram,
): AuthoringRow[] {
  const have = new Map<string, number>();
  for (const c of challenges) {
    const k = `${c.program}#${c.position}#${c.type}#${c.difficulty}`;
    have.set(k, (have.get(k) ?? 0) + 1);
  }
  const rows: AuthoringRow[] = [];
  const ordered = [...sessions].sort(
    (a, b) => a.program.localeCompare(b.program) || a.position - b.position,
  );
  for (const s of ordered) {
    const band = bandOf(s.program);
    if (!band) continue;
    for (const t of AUTHORING_TARGETS[band]) {
      const existing = have.get(`${s.program}#${s.position}#${t.type}#${t.difficulty}`) ?? 0;
      rows.push({
        band,
        program: s.program,
        position: s.position,
        domainLabel: DOMAIN_LABEL[s.domain],
        title: s.title,
        type: t.type,
        difficulty: t.difficulty,
        target: t.perSession,
        existing,
        missing: Math.max(0, t.perSession - existing),
      });
    }
  }
  return rows;
}

/** إجمالي لكل (نطاق × نوع × صعوبة). */
export function summarizeAuthoring(rows: readonly AuthoringRow[]): AuthoringSummaryRow[] {
  const map = new Map<string, AuthoringSummaryRow>();
  for (const r of rows) {
    const k = `${r.band}|${r.type}|${r.difficulty}`;
    const cur = map.get(k) ?? {
      band: r.band,
      type: r.type,
      difficulty: r.difficulty,
      target: 0,
      existing: 0,
      missing: 0,
    };
    cur.target += r.target;
    cur.existing += Math.min(r.existing, r.target);
    cur.missing += r.missing;
    map.set(k, cur);
  }
  return [...map.values()];
}
