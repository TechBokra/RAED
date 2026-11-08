import { z } from 'zod';

import { BADGE_RULE_TYPES, type BadgeRuleType, DOMAIN_RULE_TYPES } from '@/lib/badges/badges';
import { PHRASE_CONTEXT_LABELS } from '@/lib/engagement/labels';
import { seasonFormSchema } from '@/lib/engagement/seasons';

import {
  type Band,
  BANDS,
  type Cells,
  cleanText,
  DOMAIN_AR,
  type DomainId,
  normalizeForKey,
  parseBand,
  parseEnum,
  parseIntCell,
  parseIsoDate,
  parseYesNo,
  yesNo,
} from '../cells';
import { defineKind, type Refs } from '../spec';
import { cols, RowReader } from './helpers';

const ACTIVE_HELP =
  'نعم = مفعّل، لا = موقوف. اتركه فارغًا: الجديد يدخل موقوفًا والموجود يبقى كما هو. الملف يفعّل فقط ما تكتب له «نعم»';

// ───────────────────────── عبارات المرشد ─────────────────────────

type PhraseContext = keyof typeof PHRASE_CONTEXT_LABELS;

const P = cols({
  id: {
    blankKeeps: true,
    key: 'id',
    label: 'المعرّف',
    help: 'يظهر في الملف المنزَّل. فارغ للعبارة الجديدة',
    width: 12,
  },
  context: {
    key: 'context',
    label: 'السياق',
    required: true,
    help: 'متى تظهر العبارة',
    values: Object.values(PHRASE_CONTEXT_LABELS),
    example: 'ترحيب',
    width: 22,
  },
  band: {
    key: 'band',
    label: 'الفئة العمرية',
    help: 'فارغ = كل الأعمار (اكتبها نصًا: 6-9)',
    values: [...BANDS],
    example: '10-12',
    width: 12,
  },
  body: {
    key: 'body',
    label: 'العبارة',
    required: true,
    help: 'من 3 إلى 200 حرف، بنبرة ثابتة محايدة الجنس',
    width: 60,
  },
  active: { key: 'active', label: 'مفعّل', help: ACTIVE_HELP, values: ['نعم', 'لا'], width: 9 },
});

export type PhraseValue = {
  id?: string;
  context: PhraseContext;
  band: Band | null;
  body: string;
  active: boolean | null;
};

export const phrasesKind = defineKind<PhraseValue>({
  id: 'phrases',
  sheet: 'عبارات المرشد',
  title: 'عبارات المرشد',
  appearsIn: 'بطاقة رحلة الأسبوع للطفل (ترحيب، بعد الإنجاز، يوم الجلسة، راحة)',
  columns: Object.values(P),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const id = cleanText(r.raw(P.id)).toLowerCase();
    if (id !== '' && !z.uuid().safeParse(id).success)
      r.fail(P.id, 'معرّف غير صالح (اتركه فارغًا للجديد)');
    const context = r.requireValue(
      P.context,
      r.use(P.context, parseEnum<PhraseContext>(r.raw(P.context), PHRASE_CONTEXT_LABELS, 'السياق')),
    );
    const band = r.use(P.band, parseBand(r.raw(P.band)));
    const body = r.text(P.body, 3, 200);
    const active = r.use(P.active, parseYesNo(r.raw(P.active)));
    if (r.errors.length > 0 || context === null) return { ok: false, errors: r.errors };
    return { ok: true, value: { ...(id ? { id } : {}), context, band, body, active } };
  },
  keys: (v) => [
    ...(v.id ? [`id:${v.id}`] : []),
    `p:${v.context}#${v.band ?? ''}#${normalizeForKey(v.body)}`,
  ],
  idOf: (v) => v.id,
  toCells: (v): Cells => ({
    id: v.id ?? '',
    context: PHRASE_CONTEXT_LABELS[v.context] ?? v.context,
    band: v.band ?? '',
    body: v.body,
    active: v.active === null ? '' : yesNo(v.active),
  }),
  label: (v) => v.body.slice(0, 50),
});

// ───────────────────────── المواسم ─────────────────────────

const SE = cols({
  id: {
    blankKeeps: true,
    key: 'id',
    label: 'المعرّف',
    help: 'يظهر في الملف المنزَّل. فارغ للموسم الجديد',
    width: 12,
  },
  name: {
    key: 'name',
    label: 'الاسم',
    required: true,
    help: 'من 2 إلى 60 حرفًا',
    example: 'موسم رمضان',
    width: 24,
  },
  startsOn: {
    key: 'startsOn',
    label: 'يبدأ في',
    required: true,
    help: 'التاريخ بصيغة 2027-03-01 (توقيت القاهرة)',
    example: '2027-03-01',
    width: 14,
  },
  endsOn: {
    key: 'endsOn',
    label: 'ينتهي في',
    required: true,
    help: 'لا يتجاوز 120 يومًا من البداية',
    example: '2027-03-30',
    width: 14,
  },
  message: {
    key: 'message',
    label: 'الرسالة',
    help: 'رسالة قصيرة ثابتة تظهر للطفل (3 إلى 200 حرف)',
    width: 50,
  },
  active: { key: 'active', label: 'مفعّل', help: ACTIVE_HELP, values: ['نعم', 'لا'], width: 9 },
});

export type SeasonValue = {
  id?: string;
  name: string;
  startsOn: string;
  endsOn: string;
  message: string | null;
  active: boolean | null;
};

const SEASON_PATH_COLUMN: Record<string, string> = {
  name: SE.name.label,
  startsOn: SE.startsOn.label,
  endsOn: SE.endsOn.label,
  message: SE.message.label,
};

export const seasonsKind = defineKind<SeasonValue>({
  id: 'seasons',
  sheet: 'المواسم',
  title: 'المواسم',
  appearsIn: 'شريط الموسم في رحلة الأسبوع، وشارات الأنشطة الموسمية',
  columns: Object.values(SE),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const id = cleanText(r.raw(SE.id)).toLowerCase();
    if (id !== '' && !z.uuid().safeParse(id).success)
      r.fail(SE.id, 'معرّف غير صالح (اتركه فارغًا للجديد)');
    const startsOn = r.use(SE.startsOn, parseIsoDate(r.raw(SE.startsOn), 'يبدأ في')) ?? '';
    const endsOn = r.use(SE.endsOn, parseIsoDate(r.raw(SE.endsOn), 'ينتهي في')) ?? '';
    const active = r.use(SE.active, parseYesNo(r.raw(SE.active)));
    const checked = seasonFormSchema.safeParse({
      name: cleanText(r.raw(SE.name)),
      startsOn,
      endsOn,
      message: cleanText(r.raw(SE.message)),
    });
    if (!checked.success) {
      for (const issue of checked.error.issues) {
        const col = SEASON_PATH_COLUMN[String(issue.path[0])] ?? SE.name.label;
        if (!r.errors.some((e) => e.column === col))
          r.errors.push({ column: col, message: issue.message });
      }
    }
    if (r.errors.length > 0 || !checked.success) return { ok: false, errors: r.errors };
    const d = checked.data;
    return {
      ok: true,
      value: {
        ...(id ? { id } : {}),
        name: d.name,
        startsOn: d.startsOn,
        endsOn: d.endsOn,
        message: d.message,
        active,
      },
    };
  },
  keys: (v) => [...(v.id ? [`id:${v.id}`] : []), `se:${normalizeForKey(v.name)}#${v.startsOn}`],
  idOf: (v) => v.id,
  toCells: (v): Cells => ({
    id: v.id ?? '',
    name: v.name,
    startsOn: v.startsOn,
    endsOn: v.endsOn,
    message: v.message ?? '',
    active: v.active === null ? '' : yesNo(v.active),
  }),
  label: (v) => v.name,
});

// ───────────────────────── الشارات ─────────────────────────

const RULE_AR = Object.fromEntries(BADGE_RULE_TYPES.map((t) => [t.id, t.label])) as Record<
  BadgeRuleType,
  string
>;

const B = cols({
  code: {
    key: 'code',
    label: 'الرمز',
    required: true,
    help: 'رمز لاتيني فريد (حروف صغيرة وأرقام و_)، لا يتغيّر بعد الإنشاء',
    example: 'streak_4',
    width: 18,
  },
  name: {
    key: 'name',
    label: 'الاسم',
    required: true,
    help: 'اسم الشارة (2 إلى 80 حرفًا)',
    width: 24,
  },
  description: { key: 'description', label: 'الوصف', help: 'حتى 300 حرف', width: 40 },
  ruleType: {
    key: 'ruleType',
    label: 'نوع القاعدة',
    required: true,
    help: 'كيف تُمنح الشارة',
    values: Object.values(RULE_AR),
    width: 34,
  },
  domain: {
    key: 'domain',
    label: 'المحور',
    help: 'مطلوب فقط لقواعد المحور',
    values: Object.values(DOMAIN_AR),
    width: 12,
  },
  season: {
    key: 'season',
    label: 'الموسم',
    help: 'اسم موسم موجود أو وارد في ورقة المواسم؛ مطلوب لقاعدة الأنشطة الموسمية',
    width: 20,
  },
  count: {
    key: 'count',
    label: 'العدد',
    required: true,
    help: 'العدد المطلوب لنيل الشارة (1 إلى 9999)',
    example: '4',
    width: 9,
  },
  active: { key: 'active', label: 'مفعّلة', help: ACTIVE_HELP, values: ['نعم', 'لا'], width: 9 },
});

export type BadgeValue = {
  code: string;
  name: string;
  description: string | null;
  ruleType: BadgeRuleType;
  domain: DomainId | null;
  /** اسم الموسم (لا معرّفه): يُحلّ إلى معرّف عند التطبيق. */
  season: string | null;
  count: number;
  active: boolean | null;
};

export const badgesKind = defineKind<BadgeValue>({
  id: 'badges',
  sheet: 'الشارات',
  title: 'الشارات',
  appearsIn: 'جواز الأختام وشارات الطفل',
  columns: Object.values(B),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const code = cleanText(r.raw(B.code)).toLowerCase();
    if (!/^[a-z][a-z0-9_]{1,59}$/.test(code))
      r.fail(B.code, 'رمز لاتيني: يبدأ بحرف، حروف صغيرة وأرقام و_ (2 إلى 60)');
    const name = r.text(B.name, 2, 80);
    const description = r.optionalText(B.description, 300);
    const ruleType = r.requireValue(
      B.ruleType,
      r.use(B.ruleType, parseEnum<BadgeRuleType>(r.raw(B.ruleType), RULE_AR, 'نوع القاعدة')),
    );
    const domainParsed = r.use(B.domain, parseEnum<DomainId>(r.raw(B.domain), DOMAIN_AR, 'المحور'));
    const season = r.optionalText(B.season, 60);
    const count = r.requireValue(
      B.count,
      r.use(B.count, parseIntCell(r.raw(B.count), 1, 9999, 'العدد')),
    );
    const active = r.use(B.active, parseYesNo(r.raw(B.active)));
    const needsDomain = ruleType !== null && DOMAIN_RULE_TYPES.includes(ruleType);
    if (needsDomain && domainParsed === null) r.fail(B.domain, 'مطلوب لهذه القاعدة');
    if (ruleType === 'season_activities' && season === null) r.fail(B.season, 'مطلوب لهذه القاعدة');
    if (r.errors.length > 0 || ruleType === null || count === null)
      return { ok: false, errors: r.errors };
    return {
      ok: true,
      value: {
        code,
        name,
        description,
        ruleType,
        domain: needsDomain ? domainParsed : null,
        season: ruleType === 'season_activities' ? season : null,
        count,
        active,
      },
    };
  },
  keys: (v) => [`b:${v.code}`],
  toCells: (v): Cells => ({
    code: v.code,
    name: v.name,
    description: v.description ?? '',
    ruleType: RULE_AR[v.ruleType],
    domain: v.domain ? DOMAIN_AR[v.domain] : '',
    season: v.season ?? '',
    count: String(v.count),
    active: v.active === null ? '' : yesNo(v.active),
  }),
  label: (v) => `${v.name} (${v.code})`,
  checkRefs: (v, refs: Refs) =>
    v.season !== null && !refs.seasons.has(normalizeForKey(v.season))
      ? [
          {
            column: B.season.label,
            message: 'موسم غير موجود: أضفه في ورقة المواسم أو اكتب اسمًا موجودًا',
          },
        ]
      : [],
});
