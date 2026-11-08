/**
 * بيانات مشتركة للصفحات القانونية.
 * عند اعتماد النصوص من الجهة القانونية: غيّر REVIEW_STATUS إلى 'approved' وحدّث VERSION وUPDATED_AT
 * (يختفي وسم «مسودة» تلقائيًا من كل الصفحات).
 */
export const REVIEW_STATUS: 'draft' | 'approved' = 'draft';
export const VERSION = '0.2';
export const UPDATED_AT = '2026-11-08';

export const PLATFORM_NAME = 'منصة رائد';

export const DRAFT_NOTICE =
  'هذه النسخة مسودة قيد المراجعة القانونية، وقد تتغير بنودها قبل اعتمادها. سنعلن عن النسخة المعتمدة وتاريخ سريانها في هذه الصفحة.';
