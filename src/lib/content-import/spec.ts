import type { Cells } from './cells';

export type KindId =
  | 'sessions'
  | 'challenges'
  | 'missions'
  | 'phrases'
  | 'seasons'
  | 'badges'
  | 'faq'
  | 'offerings'
  | 'pagetexts';

export type Column = {
  key: string;
  /** عنوان العمود في الملف (عربي). */
  label: string;
  required?: boolean;
  /** شرح قصير يظهر كملاحظة على العنوان وفي ورقة التعليمات. */
  help: string;
  /** قيم مسموحة (قائمة منسدلة في Excel). */
  values?: readonly string[];
  example?: string;
  width?: number;
  /** للاطلاع فقط: لا يُستورد ولا يدخل في المقارنة (مثل الحالة الحالية). */
  info?: boolean;
  /** فارغًا يعني «أبقِ القيمة الحالية» (معرّفات ومعرّفات روابط) لا «امسحها». */
  blankKeeps?: boolean;
};

export type RowError = { column: string; message: string };
export type ParseResult<V> = { ok: true; value: V } | { ok: false; errors: RowError[] };

/** مراجع يتحقق منها المخطِّط: ما هو موجود في القاعدة (أو آتٍ في الملف نفسه). */
export type Refs = {
  /** slug البرنامج. */
  programs: ReadonlySet<string>;
  /** `slug#position` لكل جلسة موجودة أو آتية في الملف. */
  sessions: ReadonlySet<string>;
  /** أسماء المواسم الموجودة أو الآتية في الملف. */
  seasons: ReadonlySet<string>;
};

export interface KindSpec<V = never> {
  id: KindId;
  /** اسم الورقة في Excel (≤ 31 حرفًا). */
  sheet: string;
  title: string;
  /** أين يظهر هذا المحتوى للمستخدم. */
  appearsIn: string;
  columns: readonly Column[];
  /** مادة تمر بمراجعة: تغيير مضمونها يعيدها إلى مسودة. */
  gated: boolean;
  /** أعمدة المضمون التي يعيد تغييرها المادة المراجَعة إلى مسودة. */
  reviewColumns: readonly string[];
  /** عمود التفعيل/النشر (نعم/لا) إن وُجد. */
  activationColumn?: string;
  parse(cells: Cells): ParseResult<V>;
  /** مفاتيح المطابقة بالترتيب: المعرّف أولًا ثم المفتاح الطبيعي. */
  keys(v: V): string[];
  /** معرّف الصف إن كتبه المستخدم (للتحقق من وجوده). */
  idOf?(v: V): string | undefined;
  toCells(v: V): Cells;
  /** وصف مقروء للصف في التقارير. */
  label(v: V): string;
  checkRefs?(v: V, refs: Refs): RowError[];
}

/** نوع موحّد للسجل: القيم المحلَّلة تبقى داخل كل نوع ولا تعبر حدوده. */
export type AnyKind = KindSpec<unknown>;

export function defineKind<V>(kind: KindSpec<V>): AnyKind {
  return kind as unknown as AnyKind;
}

export function infoColumn(label = 'الحالة الحالية (للاطلاع)'): Column {
  return {
    key: 'status',
    label,
    info: true,
    help: 'للاطلاع فقط: لا يُستورد. النشر والاعتماد من شاشات الإدارة بعد المراجعة.',
    width: 16,
  };
}
