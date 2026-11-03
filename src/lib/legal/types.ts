/** كتلة محتوى: نص = فقرة، مصفوفة = قائمة نقطية. */
export type LegalBlock = string | readonly string[];

export type LegalSection = {
  /** معرّف ثابت للروابط الداخلية (#id) وفهرس المحتويات. */
  id: string;
  heading: string;
  body: readonly LegalBlock[];
};

export type LegalSlug = 'privacy' | 'terms' | 'child-protection' | 'refund';

export type LegalDoc = {
  slug: LegalSlug;
  title: string;
  /** وصف مختصر لبطاقة المستند ولوسم الوصف (SEO). */
  summary: string;
  sections: readonly LegalSection[];
};
