import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { LEGAL_ORDER } from '@/lib/legal';
import { DEFAULT_POLICY } from '@/lib/settings/platform';

import { LegalDocument } from './LegalDocument';

// الإطار يقرأ من القاعدة (الشعار والأقسام والإعلانات) وهو مكوّن خادم غير متزامن؛ المختبَر هنا محتوى الوثيقة.
vi.mock('@/components/site/MarketingShell', () => ({
  MarketingShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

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

  it('يطبّق النص المعدَّل ويملأ رموز السياسة داخله', () => {
    const html = renderToStaticMarkup(
      <LegalDocument
        slug="refund"
        settings={{ whatsapp: null, ...DEFAULT_POLICY, refundFullDays: 14 }}
        overrides={new Map([['legal.refund.title', 'سياسة الاسترداد خلال {{refundFullDays}}']])}
      />,
    );
    expect(html).toContain('سياسة الاسترداد خلال ١٤ يومًا');
  });
});
