import 'server-only';

import { cleanText } from '@/lib/content-import/cells';
import {
  type KindPlan,
  planKind,
  type PlannedRow,
  type SheetInput,
} from '@/lib/content-import/plan';
import { kindById, KINDS } from '@/lib/content-import/registry';
import type { AnyKind, KindId } from '@/lib/content-import/spec';

import { buildRefs, type Db, type IdMaps, loadExisting, loadIdMaps } from './content-import';

export type StoredSheet = {
  kind: KindId;
  columns: string[];
  rows: { n: number; cells: Record<string, string> }[];
};

/** ما يرد في الملف نفسه من جلسات ومواسم جديدة: يراه المخطِّط مرجعًا صالحًا للتحقق. */
function incomingRefs(sheets: readonly StoredSheet[]): { sessions: string[]; seasons: string[] } {
  const out = { sessions: [] as string[], seasons: [] as string[] };
  const parseAll = (
    spec: AnyKind,
    sheet: StoredSheet | undefined,
    pick: (v: never) => string,
  ): string[] =>
    (sheet?.rows ?? []).flatMap((r) => {
      const p = spec.parse(r.cells);
      return p.ok ? [pick(p.value as never)] : [];
    });
  const sessions = kindById('sessions');
  const seasons = kindById('seasons');
  if (sessions) {
    out.sessions = parseAll(
      sessions,
      sheets.find((s) => s.kind === 'sessions'),
      (v: { program: string; position: number }) => `${v.program}#${v.position}`,
    );
  }
  if (seasons) {
    out.seasons = parseAll(
      seasons,
      sheets.find((s) => s.kind === 'seasons'),
      (v: { name: string }) => cleanText(v.name),
    );
  }
  return out;
}

export type UploadPlan = { plans: KindPlan[]; ids: IdMaps };

/** يخطّط الأوراق المخزَّنة على الحالة الحالية للقاعدة (يُستدعى عند المعاينة وعند التطبيق). null عند تعذّر القراءة. */
export async function planUpload(
  db: Db,
  sheets: readonly StoredSheet[],
): Promise<UploadPlan | null> {
  const ids = await loadIdMaps(db);
  if (!ids) return null;
  const refs = buildRefs(ids, incomingRefs(sheets));
  const plans: KindPlan[] = [];
  for (const kind of KINDS) {
    const sheet = sheets.find((s) => s.kind === kind.id);
    if (!sheet) continue;
    const existing = await loadExisting(db, kind.id, ids);
    if (!existing) return null;
    const input: SheetInput = { columns: sheet.columns, rows: sheet.rows };
    plans.push(planKind(kind, input, existing, refs));
  }
  return { plans, ids };
}

export type RejectedRow = {
  n: number;
  label: string;
  errors: { column: string; message: string }[];
};

export type KindSummary = {
  kind: KindId;
  sheetErrors: string[];
  totals: KindPlan['totals'];
  fieldChanges: KindPlan['fieldChanges'];
  samples: KindPlan['samples'];
  rejected: RejectedRow[];
  rejectedOverflow: number;
  notes: string[];
};

const MAX_REJECTS_SHOWN = 100;

/** ملخص خفيف للعرض (بدل تخزين الخطة كاملة). */
export function summarize(plan: KindPlan, notes: readonly string[]): KindSummary {
  const rejected = plan.rows
    .filter((r): r is PlannedRow => r.action === 'reject')
    .map((r) => ({ n: r.n, label: r.label, errors: r.errors }));
  return {
    kind: plan.kind,
    sheetErrors: plan.sheetErrors,
    totals: plan.totals,
    fieldChanges: plan.fieldChanges,
    samples: plan.samples,
    rejected: rejected.slice(0, MAX_REJECTS_SHOWN),
    rejectedOverflow: Math.max(0, rejected.length - MAX_REJECTS_SHOWN),
    notes: [...notes],
  };
}
