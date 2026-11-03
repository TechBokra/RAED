import type { PolicyValues } from '@/lib/settings/platform';
import { policyTokens } from '@/lib/settings/platform';

import type { LegalBlock, LegalDoc } from './types';

/** يستبدل `{{token}}` في نص المستند بقيم الإعدادات. رمز مجهول يُترك ظاهرًا ليكشفه الاختبار. */
function fill(text: string, tokens: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (m, key: string) => tokens[key] ?? m);
}

function fillBlock(block: LegalBlock, tokens: Record<string, string>): LegalBlock {
  return typeof block === 'string' ? fill(block, tokens) : block.map((t) => fill(t, tokens));
}

export function renderLegalDoc(doc: LegalDoc, policy: PolicyValues): LegalDoc {
  const tokens = policyTokens(policy);
  return {
    ...doc,
    sections: doc.sections.map((s) => ({ ...s, body: s.body.map((b) => fillBlock(b, tokens)) })),
  };
}
