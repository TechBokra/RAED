import { childProtection } from './child-protection';
import { privacy } from './privacy';
import { refund } from './refund';
import { terms } from './terms';
import type { LegalDoc, LegalSlug } from './types';

export const LEGAL_DOCS: Record<LegalSlug, LegalDoc> = {
  privacy,
  terms,
  'child-protection': childProtection,
  refund,
};

/** ترتيب العرض في القوائم والتذييل. */
export const LEGAL_ORDER: readonly LegalSlug[] = ['privacy', 'terms', 'child-protection', 'refund'];
