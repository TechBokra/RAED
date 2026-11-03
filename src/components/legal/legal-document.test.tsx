import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { LEGAL_ORDER } from '@/lib/legal';

import { LegalDocument } from './LegalDocument';

describe('LegalDocument', () => {
  it.each(LEGAL_ORDER)('يعرض %s بفهرس وعنوان واحد ووسم المسودة وقناة تواصل', (slug) => {
    const html = renderToStaticMarkup(<LegalDocument slug={slug} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('محتويات الصفحة');
    expect(html).toContain('مسودة قيد المراجعة القانونية');
    expect(html).toContain('id="contact"');
  });
});
