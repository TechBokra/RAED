import {
  type Cells,
  cleanText,
  DOMAIN_AR,
  type DomainId,
  fromLines,
  normalizeForKey,
  parseEnum,
  parseIntCell,
  parseYesNo,
  toLines,
  yesNo,
} from '../cells';
import { defineKind } from '../spec';
import { cols, RowReader } from './helpers';

const ACTIVE_HELP =
  'نعم = منشور على الموقع، لا = مسودة. اتركه فارغًا: الجديد يدخل مسودة والموجود يبقى كما هو. الملف ينشر فقط ما تكتب له «نعم»';

// ───────────────────────── الأسئلة الشائعة ─────────────────────────

const FAQ_CATEGORY_AR = {
  general: 'عام',
  sessions: 'الجلسات',
  privacy: 'الخصوصية',
  payment: 'الدفع',
} as const;
type FaqCategory = keyof typeof FAQ_CATEGORY_AR;

const F = cols({
  slug: {
    blankKeeps: true,
    key: 'slug',
    label: 'الرابط المختصر',
    help: 'لاتيني (حروف وأرقام و-). اتركه فارغًا للسؤال الجديد وسيُنشأ تلقائيًا',
    width: 18,
  },
  category: {
    key: 'category',
    label: 'التصنيف',
    required: true,
    help: 'تصنيف السؤال',
    values: Object.values(FAQ_CATEGORY_AR),
    example: 'عام',
    width: 12,
  },
  question: {
    key: 'question',
    label: 'السؤال',
    required: true,
    help: 'من 5 إلى 300 حرف',
    width: 45,
  },
  answer: { key: 'answer', label: 'الجواب', required: true, help: 'من 5 إلى 3000 حرف', width: 60 },
  points: {
    key: 'points',
    label: 'النقاط',
    help: 'نقطة في كل سطر داخل الخلية (حتى 10)',
    width: 40,
  },
  sortOrder: {
    key: 'sortOrder',
    label: 'الترتيب',
    help: 'الأصغر يظهر أولًا (0 إلى 9999)',
    example: '10',
    width: 9,
  },
  active: { key: 'active', label: 'منشور', help: ACTIVE_HELP, values: ['نعم', 'لا'], width: 9 },
});

export type FaqValue = {
  slug: string | null;
  category: FaqCategory;
  question: string;
  answer: string;
  points: string[];
  sortOrder: number;
  active: boolean | null;
};

export const faqKind = defineKind<FaqValue>({
  id: 'faq',
  sheet: 'الأسئلة الشائعة',
  title: 'الأسئلة الشائعة',
  appearsIn: 'صفحة الأسئلة الشائعة العامة',
  columns: Object.values(F),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const slug = cleanText(r.raw(F.slug)).toLowerCase();
    if (slug !== '' && !/^[a-z0-9-]{3,60}$/.test(slug))
      r.fail(F.slug, 'لاتيني: حروف صغيرة وأرقام و- (3 إلى 60)');
    const category = r.requireValue(
      F.category,
      r.use(F.category, parseEnum<FaqCategory>(r.raw(F.category), FAQ_CATEGORY_AR, 'التصنيف')),
    );
    const question = r.text(F.question, 5, 300);
    const answer = r.text(F.answer, 5, 3000);
    const points = toLines(r.raw(F.points));
    if (points.length > 10 || points.some((p) => p.length > 500))
      r.fail(F.points, 'حتى 10 نقاط وكل نقطة حتى 500 حرف');
    const sortOrder = r.use(F.sortOrder, parseIntCell(r.raw(F.sortOrder), 0, 9999, 'الترتيب')) ?? 0;
    const active = r.use(F.active, parseYesNo(r.raw(F.active)));
    if (r.errors.length > 0 || category === null) return { ok: false, errors: r.errors };
    return {
      ok: true,
      value: { slug: slug || null, category, question, answer, points, sortOrder, active },
    };
  },
  keys: (v) => [...(v.slug ? [`slug:${v.slug}`] : []), `f:${normalizeForKey(v.question)}`],
  toCells: (v): Cells => ({
    slug: v.slug ?? '',
    category: FAQ_CATEGORY_AR[v.category],
    question: v.question,
    answer: v.answer,
    points: fromLines(v.points),
    sortOrder: String(v.sortOrder),
    active: v.active === null ? '' : yesNo(v.active),
  }),
  label: (v) => v.question.slice(0, 50),
});

// ───────────────────────── الورش والاستشارات ─────────────────────────

const OFFERING_KIND_AR = { workshop: 'ورشة', consultation: 'استشارة' } as const;
type OfferingKind = keyof typeof OFFERING_KIND_AR;

const O = cols({
  slug: {
    key: 'slug',
    label: 'الرابط المختصر',
    required: true,
    help: 'لاتيني فريد (حروف صغيرة وأرقام و-، 3 إلى 80). لا يتغيّر بعد الإنشاء',
    example: 'anger-workshop',
    width: 22,
  },
  kind: {
    key: 'kind',
    label: 'النوع',
    required: true,
    help: 'ورشة أو استشارة',
    values: Object.values(OFFERING_KIND_AR),
    example: 'ورشة',
    width: 10,
  },
  title: { key: 'title', label: 'العنوان', required: true, help: 'من 2 إلى 200 حرف', width: 34 },
  domain: {
    key: 'domain',
    label: 'المحور',
    help: 'اختياري',
    values: Object.values(DOMAIN_AR),
    width: 12,
  },
  category: { key: 'category', label: 'التصنيف', help: 'حتى 200 حرف', width: 20 },
  ageMin: {
    key: 'ageMin',
    label: 'العمر من',
    help: '3 إلى 25. مطلوب للورش، ويُكتب مع «العمر إلى» معًا',
    example: '8',
    width: 9,
  },
  ageMax: {
    key: 'ageMax',
    label: 'العمر إلى',
    help: '3 إلى 25، وليس أقل من «العمر من»',
    example: '12',
    width: 9,
  },
  audience: { key: 'audience', label: 'الفئة المستهدفة', help: 'حتى 200 حرف', width: 24 },
  goal: {
    key: 'goal',
    label: 'الهدف',
    help: 'حتى 1000 حرف. النشر يحتاج هدفًا أو وصفًا',
    width: 40,
  },
  description: { key: 'description', label: 'الوصف', help: 'حتى 2000 حرف', width: 50 },
  topics: { key: 'topics', label: 'المواضيع', help: 'موضوع في كل سطر داخل الخلية', width: 34 },
  activities: {
    key: 'activities',
    label: 'الأنشطة',
    help: 'نشاط في كل سطر داخل الخلية',
    width: 34,
  },
  durationNote: { key: 'durationNote', label: 'المدة', help: 'حتى 200 حرف', width: 18 },
  priceNote: {
    key: 'priceNote',
    label: 'ملاحظة السعر',
    help: 'حتى 500 حرف. السعر الفعلي يُتفق عليه عند الطلب',
    width: 24,
  },
  notes: { key: 'notes', label: 'ملاحظات', help: 'حتى 500 حرف', width: 24 },
  source: {
    key: 'source',
    label: 'المصدر',
    help: 'مرجع المادة (حتى 300 حرف). الافتراضي «ملف استيراد»',
    width: 22,
  },
  sortOrder: {
    key: 'sortOrder',
    label: 'الترتيب',
    help: 'الأصغر يظهر أولًا',
    example: '10',
    width: 9,
  },
  active: { key: 'active', label: 'منشور', help: ACTIVE_HELP, values: ['نعم', 'لا'], width: 9 },
});

export type OfferingValue = {
  slug: string;
  kind: OfferingKind;
  title: string;
  domain: DomainId | null;
  category: string | null;
  ageMin: number | null;
  ageMax: number | null;
  audience: string | null;
  goal: string | null;
  description: string | null;
  topics: string[];
  activities: string[];
  durationNote: string | null;
  priceNote: string | null;
  notes: string | null;
  source: string;
  sortOrder: number;
  active: boolean | null;
};

export const offeringsKind = defineKind<OfferingValue>({
  id: 'offerings',
  sheet: 'الورش والاستشارات',
  title: 'الورش والاستشارات',
  appearsIn: 'كتالوج الورش والاستشارات في الموقع وحساب الأسرة',
  columns: Object.values(O),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const slug = cleanText(r.raw(O.slug)).toLowerCase();
    if (!/^[a-z0-9-]{3,80}$/.test(slug)) r.fail(O.slug, 'لاتيني: حروف صغيرة وأرقام و- (3 إلى 80)');
    const kind = r.requireValue(
      O.kind,
      r.use(O.kind, parseEnum<OfferingKind>(r.raw(O.kind), OFFERING_KIND_AR, 'النوع')),
    );
    const title = r.text(O.title, 2, 200);
    const domain = r.use(O.domain, parseEnum<DomainId>(r.raw(O.domain), DOMAIN_AR, 'المحور'));
    const category = r.optionalText(O.category, 200);
    const ageMin = r.use(O.ageMin, parseIntCell(r.raw(O.ageMin), 3, 25, 'العمر من'));
    const ageMax = r.use(O.ageMax, parseIntCell(r.raw(O.ageMax), 3, 25, 'العمر إلى'));
    if ((ageMin === null) !== (ageMax === null))
      r.fail(O.ageMax, 'اكتب «العمر من» و«العمر إلى» معًا أو اتركهما فارغين');
    else if (ageMin !== null && ageMax !== null && ageMin > ageMax)
      r.fail(O.ageMax, 'أقل من «العمر من»');
    if (kind === 'workshop' && ageMin === null) r.fail(O.ageMin, 'الورشة تحتاج فئة عمرية');
    const audience = r.optionalText(O.audience, 200);
    const goal = r.optionalText(O.goal, 1000);
    const description = r.optionalText(O.description, 2000);
    const topics = toLines(r.raw(O.topics));
    const activities = toLines(r.raw(O.activities));
    const durationNote = r.optionalText(O.durationNote, 200);
    const priceNote = r.optionalText(O.priceNote, 500);
    const notes = r.optionalText(O.notes, 500);
    const source = r.optionalText(O.source, 300) ?? 'ملف استيراد';
    const sortOrder =
      r.use(O.sortOrder, parseIntCell(r.raw(O.sortOrder), 0, 99999, 'الترتيب')) ?? 0;
    const active = r.use(O.active, parseYesNo(r.raw(O.active)));
    if (active === true && goal === null && description === null)
      r.fail(O.goal, 'النشر يحتاج هدفًا أو وصفًا');
    if (r.errors.length > 0 || kind === null) return { ok: false, errors: r.errors };
    return {
      ok: true,
      value: {
        slug,
        kind,
        title,
        domain,
        category,
        ageMin,
        ageMax,
        audience,
        goal,
        description,
        topics,
        activities,
        durationNote,
        priceNote,
        notes,
        source,
        sortOrder,
        active,
      },
    };
  },
  keys: (v) => [`o:${v.slug}`],
  toCells: (v): Cells => ({
    slug: v.slug,
    kind: OFFERING_KIND_AR[v.kind],
    title: v.title,
    domain: v.domain ? DOMAIN_AR[v.domain] : '',
    category: v.category ?? '',
    ageMin: v.ageMin === null ? '' : String(v.ageMin),
    ageMax: v.ageMax === null ? '' : String(v.ageMax),
    audience: v.audience ?? '',
    goal: v.goal ?? '',
    description: v.description ?? '',
    topics: fromLines(v.topics),
    activities: fromLines(v.activities),
    durationNote: v.durationNote ?? '',
    priceNote: v.priceNote ?? '',
    notes: v.notes ?? '',
    source: v.source,
    sortOrder: String(v.sortOrder),
    active: v.active === null ? '' : yesNo(v.active),
  }),
  label: (v) => v.title.slice(0, 50),
});
