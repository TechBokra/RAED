import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { SiteTextForm } from './SiteTextForm';

const base = {
  action: async () => null,
  slotKey: 'home.hero.title',
  label: 'العنوان',
  defaultText: 'الأصل',
  initialValue: 'المعدَّل',
  initialActive: false,
  multiline: false,
  max: 80,
  tokens: [],
  legal: false,
};

describe('SiteTextForm', () => {
  it('يرسل المفتاح مخفيًا ويعرض القيمة الحالية', () => {
    const html = renderToStaticMarkup(<SiteTextForm {...base} />);
    expect(html).toContain('name="key"');
    expect(html).toContain('home.hero.title');
    expect(html).toContain('المعدَّل');
  });

  it('الموضع المتعدد يعرض حقل نص طويل', () => {
    const html = renderToStaticMarkup(<SiteTextForm {...base} multiline />);
    expect(html).toContain('<textarea');
  });
});
