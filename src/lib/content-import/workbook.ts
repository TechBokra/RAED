import 'server-only';

import ExcelJS from 'exceljs';

import { type AuthoringRow, type AuthoringSummaryRow, TYPE_AR } from './authoring';
import { type Cells, cleanText, normalizeForKey } from './cells';
import { parseCsv, toCsv } from './csv';
import type { SheetInput } from './plan';
import { kindBySheet, KINDS } from './registry';
import type { AnyKind, KindId } from './spec';
import { checkZip } from './zip-guard';

export const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_ROWS = 5000;
const MAX_COLUMNS = 40;

const INSTRUCTIONS_SHEET = 'تعليمات';
const LISTS_SHEET = 'قوائم';

export type UploadedSheet = { kind: KindId; input: SheetInput; notes: string[] };
export type UploadRead =
  { ok: true; sheets: UploadedSheet[]; ignored: string[] } | { ok: false; message: string };

// ───────────────────────── القراءة ─────────────────────────

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return cleanText(v);
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Number(v.toFixed(6)));
  if (typeof v === 'boolean') return v ? 'نعم' : 'لا';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return cleanText(v.richText.map((p) => p.text).join(''));
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
    if ('text' in v) return cleanText(String(v.text));
  }
  return '';
}

function mapHeaders(
  kind: AnyKind,
  headers: readonly string[],
): { keys: (string | null)[]; unknown: string[] } {
  const byLabel = new Map<string, string>();
  for (const c of kind.columns) {
    byLabel.set(normalizeForKey(c.label), c.key);
    byLabel.set(normalizeForKey(c.key), c.key);
  }
  const unknown: string[] = [];
  const seen = new Set<string>();
  const keys = headers.map((h) => {
    if (h === '') return null;
    const key = byLabel.get(normalizeForKey(h)) ?? null;
    if (key === null || seen.has(key)) {
      unknown.push(h);
      return null;
    }
    seen.add(key);
    return key;
  });
  return { keys, unknown };
}

function toSheet(
  kind: AnyKind,
  grid: readonly { n: number; values: string[] }[],
): UploadedSheet | null {
  const headerRow = grid.find((r) => r.values.some((v) => v !== ''));
  if (!headerRow) return null;
  const { keys, unknown } = mapHeaders(kind, headerRow.values);
  const columns = keys.filter((k): k is string => k !== null);
  const rows: { n: number; cells: Cells }[] = [];
  for (const r of grid) {
    if (r.n <= headerRow.n || r.values.every((v) => v === '')) continue;
    const cells: Cells = {};
    keys.forEach((k, i) => {
      if (k !== null) cells[k] = r.values[i] ?? '';
    });
    rows.push({ n: r.n, cells });
  }
  return {
    kind: kind.id,
    input: { columns, rows },
    notes: unknown.length > 0 ? [`عمود غير معروف تم تجاهله: ${unknown.join('، ')}`] : [],
  };
}

function detectCsvKind(header: readonly string[]): AnyKind | null {
  const labels = new Set(header.map((h) => normalizeForKey(h)));
  const fits = KINDS.filter((k) =>
    k.columns
      .filter((c) => c.required)
      .every((c) => labels.has(normalizeForKey(c.label)) || labels.has(normalizeForKey(c.key))),
  );
  if (fits.length === 1) return fits[0] ?? null;
  // أكثر من نوع يطابق المطلوب: الأعلى تطابقًا في عدد الأعمدة
  const scored = fits
    .map((k) => [k, k.columns.filter((c) => labels.has(normalizeForKey(c.label))).length] as const)
    .sort((a, b) => b[1] - a[1]);
  if (scored[0] && (!scored[1] || scored[0][1] > scored[1][1])) return scored[0][0];
  return null;
}

/**
 * يقرأ ملفًا مرفوعًا (xlsx بأوراق متعددة أو CSV لنوع واحد) إلى أوراق خام لم تُتحقق بعد.
 * مع `only` (رفع من صفحة نوع بعينه) تُقرأ ورقة ذلك النوع فقط وتُتجاهل بقية الأوراق، ويُرفض CSV لنوع آخر.
 */
export async function readUpload(
  buffer: Buffer,
  fileName: string,
  only?: KindId,
): Promise<UploadRead> {
  if (buffer.length === 0) return { ok: false, message: 'الملف فارغ.' };
  if (buffer.length > MAX_FILE_BYTES) return { ok: false, message: 'الملف أكبر من 4 ميجا.' };
  const isZip = buffer[0] === 0x50 && buffer[1] === 0x4b;
  const lower = fileName.toLowerCase();
  const sheets: UploadedSheet[] = [];
  const ignored: string[] = [];

  if (isZip || lower.endsWith('.xlsx')) {
    if (!isZip) return { ok: false, message: 'الملف ليس مصنف Excel (xlsx) سليمًا.' };
    const guard = checkZip(buffer);
    if (!guard.ok) return { ok: false, message: guard.message };
    const wb = new ExcelJS.Workbook();
    try {
      await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    } catch {
      return {
        ok: false,
        message: 'تعذّرت قراءة المصنف. تأكد أنه xlsx غير تالف وغير محمي بكلمة سر.',
      };
    }
    for (const ws of wb.worksheets) {
      const kind = kindBySheet(ws.name);
      if (!kind || (only && kind.id !== only)) {
        if (ws.name !== INSTRUCTIONS_SHEET && ws.name !== LISTS_SHEET) ignored.push(ws.name);
        continue;
      }
      if (ws.columnCount > MAX_COLUMNS)
        return { ok: false, message: `ورقة «${ws.name}» فيها أعمدة كثيرة.` };
      const grid: { n: number; values: string[] }[] = [];
      ws.eachRow({ includeEmpty: false }, (row, n) => {
        const values: string[] = [];
        for (let c = 1; c <= ws.columnCount; c++) values.push(cellText(row.getCell(c).value));
        grid.push({ n, values });
      });
      const sheet = toSheet(kind, grid);
      if (sheet) sheets.push(sheet);
    }
  } else if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = buffer.toString('utf8');
    if (text.includes('�')) {
      return { ok: false, message: 'ترميز الملف غير UTF-8. احفظه من Excel بصيغة «CSV UTF-8».' };
    }
    const records = parseCsv(text);
    const header = records[0]?.map((h) => cleanText(h)) ?? [];
    const detected = detectCsvKind(header);
    const scoped = only ? KINDS.find((k) => k.id === only) : undefined;
    if (scoped && detected && detected.id !== scoped.id) {
      return {
        ok: false,
        message: `هذا الملف يبدو لنوع «${detected.sheet}» وليس «${scoped.sheet}». ارفعه من صفحة نوعه أو استعمل قالب «${scoped.sheet}».`,
      };
    }
    const kind = detected ?? scoped;
    if (!kind) {
      return {
        ok: false,
        message:
          'لم أتعرّف على نوع المحتوى من عناوين الأعمدة. استعمل قالبًا منزَّلًا من هذه الصفحة.',
      };
    }
    const grid = records.map((r, i) => ({ n: i + 1, values: r.map((v) => cleanText(v)) }));
    const sheet = toSheet(kind, grid);
    if (sheet) sheets.push(sheet);
  } else {
    return { ok: false, message: 'الصيغة غير مدعومة: ارفع ملف .xlsx أو .csv.' };
  }

  if (only && sheets.length === 0) {
    const k = KINDS.find((x) => x.id === only);
    return {
      ok: false,
      message: `لم أجد في الملف ورقة «${k?.sheet ?? only}». نزّل قالب هذا النوع من هذه الصفحة ولا تغيّر اسم الورقة.`,
    };
  }
  const total = sheets.reduce((n, s) => n + s.input.rows.length, 0);
  if (total > MAX_TOTAL_ROWS)
    return {
      ok: false,
      message: `الملف يحوي ${total} صفًا؛ الحد ${MAX_TOTAL_ROWS}. قسّمه على دفعات.`,
    };
  if (sheets.length === 0)
    return {
      ok: false,
      message: 'لم أجد أوراقًا بأسماء المحتوى المعروفة. استعمل القالب المنزَّل.',
    };
  return { ok: true, sheets, ignored };
}

// ───────────────────────── الكتابة (قالب أو تصدير) ─────────────────────────

const HEADER_FILL = 'FFE8F0EA';
const INFO_FILL = 'FFEFEFEF';
const MAX_VALIDATED_ROWS = 2000;

function addInstructions(wb: ExcelJS.Workbook, kinds: readonly AnyKind[]): void {
  const ws = wb.addWorksheet(INSTRUCTIONS_SHEET, { views: [{ rightToLeft: true }] });
  ws.columns = [{ width: 28 }, { width: 10 }, { width: 70 }, { width: 40 }, { width: 22 }];
  const intro: string[] = [
    'كيف تعمل التغذية بالملفات',
    '١. نزّل «المحتوى الحالي» من الصفحة، وعدّل الخلايا أو أضف صفوفًا جديدة في آخر الورقة، أو ابدأ من القالب الفارغ.',
    '٢. ارفع الملف. ستظهر معاينة بعدد ما سيُضاف وما سيتعدّل وما سيُرفض لكل نوع، ولا يتغير شيء قبل أن تؤكد.',
    '٣. لا يحذف الملف شيئًا. لإيقاف مادة اكتب «لا» في عمود التفعيل أو استعمل شاشة الإدارة.',
    '٤. الملف لا ينشر ولا يعتمد مادة مراجَعة: الجلسات والتحديات والمهام تدخل «مسودة»، وأي تغيير في مضمون مادة معتمدة أو منشورة يعيدها مسودة لتراجعها وتنشرها من شاشاتها.',
    '٥. التحدي الذي سبق إسناده لأطفال لا يتغير نصه ولا خياراته (يُعدَّل شرحه وصعوبته فقط). أضف تحديًا جديدًا بدلًا منه.',
    '٦. عمود «المعرّف» يظهر في الملف المنزَّل: لا تغيّره. اتركه فارغًا للمادة الجديدة. العمود الرمادي «للاطلاع» لا يُستورد.',
    '٧. يمكن حذف عمود اختياري كاملًا (تبقى قيمه كما هي)، لكن لا تغيّر عناوين الأعمدة ولا أسماء الأوراق. الأرقام العربية مقبولة. الحد: 4 ميجا و5000 صف.',
    '٨. اكتب الفئة العمرية نصًا (6-9) كي لا يحوّلها Excel إلى تاريخ. القوائم المنسدلة تساعدك.',
  ];
  const fullRow = (text: string, opts: { bold?: boolean; size?: number } = {}): void => {
    const row = ws.addRow([text]);
    ws.mergeCells(row.number, 1, row.number, 5);
    const cell = row.getCell(1);
    cell.font = { bold: opts.bold ?? false, size: opts.size ?? 11 };
    cell.alignment = { wrapText: true, vertical: 'top', readingOrder: 'rtl' };
    row.height = 18 * Math.max(1, Math.ceil(text.length / 120));
  };
  intro.forEach((line, i) => fullRow(line, { bold: i === 0, size: i === 0 ? 14 : 11 }));
  for (const k of kinds) {
    ws.addRow([]);
    fullRow(`ورقة «${k.sheet}» — ${k.title}`, { bold: true, size: 12 });
    fullRow(`تظهر في: ${k.appearsIn}`);
    fullRow(
      k.gated
        ? 'مادة تمر بمراجعة: تدخل مسودة، وتغيير مضمونها يعيدها مسودة.'
        : 'تتحكم أنت في تفعيلها بعمود «نعم/لا»؛ الجديد يدخل موقوفًا ما لم تكتب «نعم».',
    );
    const head = ws.addRow(['العمود', 'مطلوب', 'الشرح', 'القيم المسموحة', 'مثال']);
    head.eachCell((c) => {
      c.font = { bold: true };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    });
    for (const c of k.columns) {
      const r = ws.addRow([
        c.label,
        c.required ? 'نعم' : '',
        c.help,
        c.values?.join(' | ') ?? '',
        c.example ?? '',
      ]);
      r.eachCell((cell) => {
        cell.alignment = { wrapText: true, vertical: 'top', readingOrder: 'rtl' };
      });
    }
  }
}

function addKindSheet(
  wb: ExcelJS.Workbook,
  kind: AnyKind,
  rows: readonly Cells[],
  listRefs: Map<string, string>,
): void {
  const ws = wb.addWorksheet(kind.sheet, {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
  });
  ws.columns = kind.columns.map((c) => ({
    width: c.width ?? 20,
    style: { numFmt: '@', alignment: { wrapText: true, vertical: 'top', readingOrder: 'rtl' } },
  }));
  const header = ws.getRow(1);
  kind.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.label;
    cell.font = { bold: true, color: { argb: c.info ? 'FF666666' : 'FF1B4332' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: c.info ? INFO_FILL : HEADER_FILL },
    };
    cell.alignment = {
      wrapText: true,
      vertical: 'middle',
      horizontal: 'center',
      readingOrder: 'rtl',
    };
    cell.note = `${c.required ? '(مطلوب) ' : ''}${c.help}`;
  });
  header.height = 30;
  rows.forEach((cells, r) => {
    const row = ws.getRow(r + 2);
    kind.columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      cell.value = cells[c.key] ?? '';
      if (c.info) cell.font = { color: { argb: 'FF888888' } };
    });
  });
  const validated = Math.min(MAX_VALIDATED_ROWS, Math.max(300, rows.length + 300));
  kind.columns.forEach((c, i) => {
    const ref = listRefs.get(`${kind.id}.${c.key}`);
    if (!ref) return;
    for (let r = 2; r <= validated + 1; r++) {
      ws.getCell(r, i + 1).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [ref],
        showErrorMessage: true,
        errorTitle: 'قيمة غير مسموحة',
        error: `اختر من القائمة: ${c.values?.slice(0, 6).join('، ')}`,
      };
    }
  });
}

/** مصنف قالب (فارغ) أو تصدير للمحتوى الحالي بنفس الأعمدة، للتعديل ثم إعادة الرفع. */
export async function buildWorkbook(
  kinds: readonly AnyKind[],
  data: ReadonlyMap<KindId, readonly Cells[]>,
  extra?: (wb: ExcelJS.Workbook) => void,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'منصة رائد';
  addInstructions(wb, kinds);

  const lists = wb.addWorksheet(LISTS_SHEET, { state: 'hidden' });
  const listRefs = new Map<string, string>();
  let col = 0;
  for (const k of kinds) {
    for (const c of k.columns) {
      if (!c.values) continue;
      col += 1;
      c.values.forEach((v, i) => {
        lists.getCell(i + 1, col).value = v;
      });
      const letter = lists.getColumn(col).letter;
      listRefs.set(
        `${k.id}.${c.key}`,
        `'${LISTS_SHEET}'!$${letter}$1:$${letter}$${c.values.length}`,
      );
    }
  }
  for (const k of kinds) addKindSheet(wb, k, data.get(k.id) ?? [], listRefs);
  extra?.(wb);
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out as ArrayBuffer);
}

/** CSV لنوع واحد (رأس + صفوف) بترتيب أعمدة القالب. */
export function buildCsv(kind: AnyKind, rows: readonly Cells[]): string {
  return toCsv([
    kind.columns.map((c) => c.label),
    ...rows.map((r) => kind.columns.map((c) => r[c.key] ?? '')),
  ]);
}

const PLAN_SHEET = 'خطة التأليف';
const SUMMARY_SHEET = 'ملخص الفجوات';

function styledHeader(
  ws: ExcelJS.Worksheet,
  labels: readonly string[],
  widths: readonly number[],
): void {
  ws.columns = widths.map((width) => ({ width }));
  const row = ws.getRow(1);
  labels.forEach((l, i) => {
    const c = row.getCell(i + 1);
    c.value = l;
    c.font = { bold: true, color: { argb: 'FF1B4332' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEADER_FILL } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
  });
  row.height = 28;
}

/**
 * قالب التأليف: ورقة «التحديات» فارغة بالقوائم المنسدلة، ومعها «خطة التأليف» (الناقص لكل جلسة)
 * و«ملخص الفجوات». الورقتان الإضافيتان للاطلاع فقط ويتجاهلهما الرفع.
 */
export async function buildAuthoringWorkbook(
  challenges: AnyKind,
  plan: readonly AuthoringRow[],
  summary: readonly AuthoringSummaryRow[],
): Promise<Buffer> {
  return buildWorkbook([challenges], new Map(), (wb) => {
    const sum = wb.addWorksheet(SUMMARY_SHEET, {
      views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
    });
    styledHeader(
      sum,
      ['الفئة', 'النوع', 'الصعوبة', 'المطلوب', 'الموجود', 'الناقص'],
      [10, 18, 10, 10, 10, 10],
    );
    summary.forEach((s) => {
      sum.addRow([s.band, TYPE_AR[s.type], s.difficulty, s.target, s.existing, s.missing]);
    });
    sum.addRow([]);
    const total = summary.reduce((n, s) => n + s.missing, 0);
    const note = sum.addRow([
      `إجمالي الناقص: ${total} تحديًا. اكتبها في ورقة «${challenges.sheet}» ثم ارفع الملف.`,
    ]);
    note.getCell(1).font = { bold: true };

    const ws = wb.addWorksheet(PLAN_SHEET, {
      views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }],
    });
    styledHeader(
      ws,
      [
        'الفئة',
        'البرنامج',
        'رقم الجلسة',
        'المحور',
        'عنوان الجلسة',
        'النوع المطلوب',
        'الصعوبة',
        'المطلوب',
        'الموجود',
        'الناقص',
      ],
      [9, 16, 10, 10, 40, 18, 9, 9, 9, 9],
    );
    plan
      .filter((r) => r.missing > 0)
      .forEach((r) => {
        ws.addRow([
          r.band,
          r.program,
          r.position,
          r.domainLabel,
          r.title,
          TYPE_AR[r.type],
          r.difficulty,
          r.target,
          r.existing,
          r.missing,
        ]);
      });
  });
}
