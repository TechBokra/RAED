import { slotByKey, type TextSlot } from '@/lib/site-texts/slots';

import { type Cells, cleanText, parseYesNo, yesNo } from '../cells';
import { defineKind } from '../spec';
import { cols, RowReader } from './helpers';

const P = cols({
  key: {
    key: 'key',
    label: 'المفتاح',
    required: true,
    help: 'معرّف الموضع. لا تغيّره ولا تحذف صفًّا (موضع غير معروف يُرفض)',
    width: 30,
  },
  page: { key: 'page', label: 'الصفحة', info: true, help: 'للاطلاع فقط', width: 16 },
  section: { key: 'section', label: 'القسم', info: true, help: 'للاطلاع فقط', width: 24 },
  field: { key: 'field', label: 'الحقل', info: true, help: 'للاطلاع فقط', width: 24 },
  defaultText: {
    key: 'defaultText',
    label: 'النص الافتراضي في الموقع',
    info: true,
    help: 'النص الأصلي المكتوب في الموقع. لا يُستورد؛ اكتب نصًّا مطابقًا له في عمود «النص» للرجوع إليه',
    width: 50,
  },
  text: {
    key: 'text',
    label: 'النص',
    required: true,
    help: 'النص المعروض في الموقع. الوثائق القانونية: فقرة في كل سطر، والقوائم بسطور تبدأ بـ «• ». الرموز {{…}} تُملأ آليًا من الإعدادات فلا تغيّرها',
    width: 60,
  },
  active: {
    key: 'active',
    label: 'منشور',
    help: 'نعم = يظهر هذا النص في الموقع الآن. لا = يعود النص الافتراضي. الفارغ = يبقى الوضع الحالي، والتعديل الجديد يُحفظ غير منشور ما لم تكتب «نعم»',
    values: ['نعم', 'لا'],
    width: 9,
  },
  status: {
    key: 'status',
    label: 'الحالة الحالية (للاطلاع)',
    info: true,
    help: 'للاطلاع فقط: افتراضي الموقع، أو معدَّل منشور، أو معدَّل غير منشور',
    width: 20,
  },
});

export type PageTextValue = { key: string; text: string; active: boolean | null };

function checkTokens(slot: TextSlot, text: string): string | null {
  const found = [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1] ?? '');
  const unknown = found.filter((t) => !slot.tokens.includes(t));
  return unknown.length > 0
    ? `رمز غير معروف: ${[...new Set(unknown)].map((t) => `{{${t}}}`).join('، ')}`
    : null;
}

export const pageTextsKind = defineKind<PageTextValue>({
  id: 'pagetexts',
  sheet: 'نصوص الصفحات',
  title: 'نصوص صفحات الموقع',
  appearsIn:
    'الصفحة الرئيسية، وترويسات الصفحات العامة، والوثائق القانونية (الخصوصية والشروط والاسترداد وحماية الطفل)',
  columns: Object.values(P),
  gated: false,
  reviewColumns: [],
  activationColumn: 'active',
  parse(cells) {
    const r = new RowReader(cells);
    const key = cleanText(r.raw(P.key)).toLowerCase();
    const slot = slotByKey(key);
    if (key === '') r.fail(P.key, 'مطلوب');
    else if (!slot) r.fail(P.key, 'موضع غير معروف: استعمل مفاتيح الملف المنزَّل ولا تغيّرها');
    let text = '';
    if (slot) {
      text = r.text(P.text, 1, slot.max);
      if (text !== '' && !slot.multiline && text.includes('\n'))
        r.fail(P.text, 'سطر واحد فقط في هذا الموضع');
      const tokenError = text === '' ? null : checkTokens(slot, text);
      if (tokenError) r.fail(P.text, tokenError);
    } else if (cleanText(r.raw(P.text)) === '') {
      r.fail(P.text, 'مطلوب');
    }
    const active = r.use(P.active, parseYesNo(r.raw(P.active)));
    if (r.errors.length > 0) return { ok: false, errors: r.errors };
    return { ok: true, value: { key, text, active } };
  },
  keys: (v) => [`t:${v.key}`],
  toCells(v): Cells {
    const slot = slotByKey(v.key);
    return {
      key: v.key,
      page: slot?.pageLabel ?? '',
      section: slot?.section ?? '',
      field: slot?.field ?? '',
      defaultText: slot?.text ?? '',
      text: v.text,
      active: v.active === null ? '' : yesNo(v.active),
    };
  },
  label: (v) => {
    const slot = slotByKey(v.key);
    return slot ? `${slot.pageLabel} · ${slot.field}` : v.key;
  },
});
