import type { LegalDoc } from '@/lib/legal/types';

import type { TextBag } from './bag';
import { textToBlocks } from './blocks';
import { MARKETING_SLOTS, type MarketingKey } from './marketing';

/** النصوص المنشورة المعدَّلة فقط (مفتاح ← نص). ما ليس فيها يُعرض بنصه الافتراضي. */
export type Overrides = ReadonlyMap<string, string>;
export type Texts = (key: MarketingKey) => string;

const DEFAULTS = new Map<string, string>(MARKETING_SLOTS.map((s) => [s.key, s.text]));

export function makeTexts(overrides: Overrides): Texts {
  return (key) => overrides.get(key) ?? DEFAULTS.get(key) ?? '';
}

/** النصوص الافتراضية (للاختبارات ولحالة تعذّر القراءة). */
export const DEFAULT_TEXTS: Texts = makeTexts(new Map());

/** يطبّق النصوص المعدَّلة المنشورة على وثيقة قانونية (العنوان والوصف وعناوين الأقسام ونصوصها). */
export function applyLegalTexts(doc: LegalDoc, overrides: Overrides): LegalDoc {
  const p = `legal.${doc.slug}`;
  return {
    ...doc,
    title: overrides.get(`${p}.title`) ?? doc.title,
    summary: overrides.get(`${p}.summary`) ?? doc.summary,
    sections: doc.sections.map((s) => {
      const body = overrides.get(`${p}.${s.id}.body`);
      return {
        ...s,
        heading: overrides.get(`${p}.${s.id}.heading`) ?? s.heading,
        body: body === undefined ? s.body : textToBlocks(body),
      };
    }),
  };
}

/** يستبدل `{{name}}` بقيمة؛ الرمز غير المعرَّف يُترك كما هو. */
export function fillTokens(text: string, values: Readonly<Record<string, string>>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (m, k: string) => values[k] ?? m);
}

/** حقيبة نصوص جاهزة لكل مواضع بادئة معيّنة (لتمريرها إلى مكوّن متصفح؛ الدوال لا تعبر حد العميل). */
export function textsFor(t: Texts, prefix: string): TextBag {
  return Object.fromEntries(
    MARKETING_SLOTS.filter((s) => s.key.startsWith(prefix)).map((s) => [s.key, t(s.key)]),
  );
}
