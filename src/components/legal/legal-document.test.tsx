import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { LEGAL_ORDER } from '@/lib/legal';
import { DEFAULT_POLICY } from '@/lib/settings/platform';

import { LegalDocument } from './LegalDocument';

describe('LegalDocument', () => {
  it.each(LEGAL_ORDER)('يعرض %s بفهرس وعنوان واحد ووسم المسودة وقناة تواصل', (slug) => {
    const html = renderToStaticMarkup(<LegalDocument slug={slug} />);
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('محتويات الصفحة');
    expect(html).toContain('مسودة قيد المراجعة القانونية');
    expect(html).toContain('id="contact"');
  });

  it('يعرض رقم واتساب وقيم السياسة من الإعدادات', () => {
    const html = renderToStaticMarkup(
      <LegalDocument
        slug="refund"
        settings={{ whatsapp: '201111606577', ...DEFAULT_POLICY, refundFullDays: 14 }}
      />,
    );
    expect(html).toContain('https://wa.me/201111606577');
    expect(html).toContain('+201111606577');
    expect(html).toContain('١٤ يومًا');
  });
});
