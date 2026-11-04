import { VERSION } from './meta';

/**
 * البنود الأربعة التي يوافق عليها ولي الأمر قبل أول اشتراك (وعند تغيّر نسخة النصوص).
 * المفاتيح مطابقة لقيد guardian_consents.kind في القاعدة.
 */
export const CONSENT_ITEMS = [
  { kind: 'terms', label: 'شروط الاستخدام', href: '/terms' },
  { kind: 'privacy', label: 'سياسة الخصوصية', href: '/privacy' },
  { kind: 'child_protection', label: 'سياسة حماية الطفل', href: '/child-protection' },
] as const;

export const GUARDIAN_AUTHORITY_TEXT = 'أقرّ بأنني ولي أمر الطفل أو من له الولاية القانونية عليه.';

const CONSENT_KINDS = ['terms', 'privacy', 'child_protection', 'guardian_authority'] as const;
export type ConsentKind = (typeof CONSENT_KINDS)[number];

export const CONSENT_KIND_LABELS: Record<ConsentKind, string> = {
  terms: 'شروط الاستخدام',
  privacy: 'سياسة الخصوصية',
  child_protection: 'سياسة حماية الطفل',
  guardian_authority: 'الإقرار بالولاية على الطفل',
};

/** النسخة الحالية من النصوص المعروضة للموافقة. */
export const CURRENT_CONSENT_VERSION = VERSION;

/** هل لدى الولي كل البنود الأربعة بالنسخة الحالية؟ (دالة صرفة قابلة للاختبار). */
export function consentsComplete(kindsAtCurrentVersion: readonly string[]): boolean {
  const have = new Set(kindsAtCurrentVersion);
  return CONSENT_KINDS.every((k) => have.has(k));
}
