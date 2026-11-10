import { LEGAL_DOCS, LEGAL_ORDER } from '@/lib/legal';
import { DEFAULT_POLICY, policyTokens } from '@/lib/settings/platform';
import { blocksToText } from '@/lib/site-texts/blocks';

import { MARKETING_PAGES, MARKETING_SLOTS, type SlotDef } from './marketing';

/** موضع نصي قابل للإدارة بالملفات: ما يظهر افتراضيًا + حدود ما يُقبل. */
export type TextSlot = {
  key: string;
  page: string;
  pageLabel: string;
  section: string;
  field: string;
  /** النص الافتراضي (من الكود). */
  text: string;
  /** يقبل أسطرًا متعددة (فقرات وقوائم)؟ وإلا سطر واحد. */
  multiline: boolean;
  max: number;
  /** رموز `{{name}}` المسموحة. */
  tokens: readonly string[];
  /** من الوثائق القانونية (يستحق تنبيهًا أشد في المعاينة والمراجعة). */
  legal: boolean;
};

const LEGAL_TOKENS = Object.keys(policyTokens(DEFAULT_POLICY));

function buildSlots(): TextSlot[] {
  const out: TextSlot[] = (MARKETING_SLOTS as readonly SlotDef[]).map((d) => ({
    key: d.key,
    page: d.page,
    pageLabel: MARKETING_PAGES[d.page] ?? d.page,
    section: d.section,
    field: d.field,
    text: d.text,
    multiline: false,
    max: d.max ?? 600,
    tokens: d.tokens ?? [],
    legal: false,
  }));
  for (const slug of LEGAL_ORDER) {
    const doc = LEGAL_DOCS[slug];
    const base = { page: slug, pageLabel: doc.title, tokens: LEGAL_TOKENS, legal: true };
    out.push({
      ...base,
      key: `legal.${slug}.title`,
      section: 'الترويسة',
      field: 'العنوان',
      text: doc.title,
      multiline: false,
      max: 200,
    });
    out.push({
      ...base,
      key: `legal.${slug}.summary`,
      section: 'الترويسة',
      field: 'الوصف المختصر',
      text: doc.summary,
      multiline: false,
      max: 800,
    });
    for (const s of doc.sections) {
      out.push({
        ...base,
        key: `legal.${slug}.${s.id}.heading`,
        section: s.heading,
        field: 'عنوان القسم',
        text: s.heading,
        multiline: false,
        max: 200,
      });
      out.push({
        ...base,
        key: `legal.${slug}.${s.id}.body`,
        section: s.heading,
        field: 'نص القسم (فقرة في كل سطر، والقوائم بسطور تبدأ بـ «• »)',
        text: blocksToText(s.body),
        multiline: true,
        max: 8000,
      });
    }
  }
  return out;
}

export const TEXT_SLOTS: readonly TextSlot[] = buildSlots();

const BY_KEY = new Map(TEXT_SLOTS.map((s) => [s.key, s]));
export const slotByKey = (key: string): TextSlot | undefined => BY_KEY.get(key);
