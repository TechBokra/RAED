import { type Cells, cleanText } from './cells';
import type { AnyKind, KindId, Refs, RowError } from './spec';

/** ورقة مقروءة من الملف: أعمدة موجودة (مفاتيح) وصفوف بخلايا نصية. */
export type SheetInput = {
  columns: readonly string[];
  rows: readonly { n: number; cells: Cells }[];
};

export type ExistingRow = {
  /** معرّف الصف في القاعدة (لا يدخل في المقارنة). */
  id: string;
  value: unknown;
  /** معتمد/منشور حاليًا (للمواد التي تمر بمراجعة). */
  reviewed: boolean;
  /** نص حالة الصف الحالية للعرض في التصدير (عمود «للاطلاع»). */
  status?: string;
  /** أعمدة لا يجوز تغييرها لهذا الصف (مثل تحدٍّ سبق إسناده لطفل) مع السبب. */
  locked?: { columns: readonly string[]; reason: string };
};

export type PlannedRow = {
  n: number;
  action: 'add' | 'update' | 'same' | 'reject';
  label: string;
  /** القيمة النهائية بعد دمج الأعمدة الغائبة (لغير المرفوض). */
  value?: unknown;
  existingId?: string;
  changed: string[];
  /** مادة مراجَعة سيعيدها التغيير إلى مسودة. */
  revert: boolean;
  activation: 'on' | 'off' | null;
  errors: RowError[];
};

export type KindTotals = {
  add: number;
  update: number;
  same: number;
  reject: number;
  revert: number;
  activate: number;
  deactivate: number;
};

export type ChangeSample = {
  n: number;
  label: string;
  changes: { column: string; before: string; after: string }[];
};

export type KindPlan = {
  kind: KindId;
  sheetErrors: string[];
  rows: PlannedRow[];
  totals: KindTotals;
  /** عدد الصفوف المعدَّلة لكل عمود: «كم التحسينات على كل حقل». */
  fieldChanges: { column: string; count: number }[];
  samples: ChangeSample[];
};

const SAMPLE_ROWS = 4;
const clip = (s: string): string => (s.length > 140 ? `${s.slice(0, 140)}…` : s);

function emptyTotals(): KindTotals {
  return { add: 0, update: 0, same: 0, reject: 0, revert: 0, activate: 0, deactivate: 0 };
}

function pick(cells: Cells, columns: readonly string[]): Cells {
  const out: Cells = {};
  for (const k of columns) out[k] = cells[k] ?? '';
  return out;
}

/** يخطّط تطبيق ورقة على المحتوى الحالي دون أي كتابة: ماذا يُضاف، يتعدّل، يبقى، يُرفض. */
export function planKind(
  spec: AnyKind,
  sheet: SheetInput,
  existing: readonly ExistingRow[],
  refs: Refs,
): KindPlan {
  const plan: KindPlan = {
    kind: spec.id,
    sheetErrors: [],
    rows: [],
    totals: emptyTotals(),
    fieldChanges: [],
    samples: [],
  };
  const present = new Set(sheet.columns);
  const missing = spec.columns.filter((c) => c.required && !c.info && !present.has(c.key));
  if (missing.length > 0) {
    plan.sheetErrors.push(`أعمدة مطلوبة ناقصة: ${missing.map((c) => c.label).join('، ')}`);
    return plan;
  }

  const index = new Map<string, ExistingRow>();
  for (const e of existing) for (const k of spec.keys(e.value as never)) index.set(k, e);

  const comparable = spec.columns.filter((c) => !c.info && c.key !== spec.activationColumn);
  const labelOf = new Map(spec.columns.map((c) => [c.key, c.label]));
  const seen = new Set<string>();
  const fieldCounts = new Map<string, number>();

  for (const row of sheet.rows) {
    const reject = (errors: RowError[], label = `سطر ${row.n}`): void => {
      plan.rows.push({
        n: row.n,
        action: 'reject',
        label,
        changed: [],
        revert: false,
        activation: null,
        errors,
      });
    };
    let cells = pick(row.cells, sheet.columns);
    const first = spec.parse(cells);
    if (!first.ok) {
      reject(first.errors);
      continue;
    }
    const key0 = spec.keys(first.value as never)[0] as string;
    const label = spec.label(first.value as never);
    if (seen.has(key0)) {
      reject([{ column: '—', message: 'مكرَّر في الملف نفسه' }], label);
      continue;
    }
    seen.add(key0);

    const old = index.get(key0);
    if (!old && spec.idOf?.(first.value as never)) {
      reject(
        [{ column: 'المعرّف', message: 'غير موجود في المنصة: اتركه فارغًا للمادة الجديدة' }],
        label,
      );
      continue;
    }

    let value = first.value;
    if (old) {
      const oldCells = spec.toCells(old.value as never);
      const fill = spec.columns.filter(
        (c) =>
          !c.info &&
          ((!present.has(c.key) && !c.required) ||
            ((c.blankKeeps || c.key === spec.activationColumn) && (cells[c.key] ?? '') === '')),
      );
      if (fill.length > 0) {
        cells = { ...cells };
        for (const c of fill) cells[c.key] = oldCells[c.key] ?? '';
        const merged = spec.parse(cells);
        if (!merged.ok) {
          reject(merged.errors, label);
          continue;
        }
        value = merged.value;
      }
    }

    const refErrors = spec.checkRefs?.(value as never, refs) ?? [];
    if (refErrors.length > 0) {
      reject(refErrors, label);
      continue;
    }

    const newCells = spec.toCells(value as never);
    if (!old) {
      const on = spec.activationColumn !== undefined && newCells[spec.activationColumn] === 'نعم';
      plan.rows.push({
        n: row.n,
        action: 'add',
        label,
        value,
        changed: [],
        revert: false,
        activation: on ? 'on' : null,
        errors: [],
      });
      continue;
    }

    const oldCells = spec.toCells(old.value as never);
    const changed = comparable
      .filter((c) => cleanText(newCells[c.key]) !== cleanText(oldCells[c.key]))
      .map((c) => c.key);
    let activation: 'on' | 'off' | null = null;
    if (spec.activationColumn) {
      const a = newCells[spec.activationColumn] ?? '';
      const b = oldCells[spec.activationColumn] ?? '';
      if (a !== b) activation = a === 'نعم' ? 'on' : 'off';
    }
    if (changed.length === 0 && activation === null) {
      plan.rows.push({
        n: row.n,
        action: 'same',
        label,
        value,
        existingId: old.id,
        changed: [],
        revert: false,
        activation: null,
        errors: [],
      });
      continue;
    }
    const lockedHit = old.locked ? changed.filter((c) => old.locked?.columns.includes(c)) : [];
    if (old.locked && lockedHit.length > 0) {
      reject(
        [
          {
            column: lockedHit.map((c) => labelOf.get(c) ?? c).join('، '),
            message: old.locked.reason,
          },
        ],
        label,
      );
      continue;
    }
    const revert =
      spec.gated && old.reviewed && changed.some((c) => spec.reviewColumns.includes(c));
    plan.rows.push({
      n: row.n,
      action: 'update',
      label,
      value,
      existingId: old.id,
      changed,
      revert,
      activation,
      errors: [],
    });
    for (const c of changed) fieldCounts.set(c, (fieldCounts.get(c) ?? 0) + 1);
    if (plan.samples.length < SAMPLE_ROWS && changed.length > 0) {
      plan.samples.push({
        n: row.n,
        label,
        changes: changed.slice(0, 4).map((c) => ({
          column: labelOf.get(c) ?? c,
          before: clip(oldCells[c] ?? ''),
          after: clip(newCells[c] ?? ''),
        })),
      });
    }
  }

  for (const r of plan.rows) {
    plan.totals[r.action] += 1;
    if (r.revert) plan.totals.revert += 1;
    if (r.activation === 'on') plan.totals.activate += 1;
    if (r.activation === 'off') plan.totals.deactivate += 1;
  }
  plan.fieldChanges = [...fieldCounts.entries()]
    .map(([k, count]) => ({ column: labelOf.get(k) ?? k, count }))
    .sort((a, b) => b.count - a.count);
  return plan;
}
