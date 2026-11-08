import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { buildReadiness } from '@/lib/engagement/readiness';

import { LaunchReadiness } from './LaunchReadiness';

const base = {
  policiesApproved: false,
  sensitivePublished: 12,
  activePhraseContexts: ['welcome'],
  requiredPhraseContexts: ['welcome', 'done'],
};

describe('LaunchReadiness', () => {
  it('يعرض عدد الموانع والبنود ورابط التحديات', () => {
    const html = renderToStaticMarkup(
      <LaunchReadiness readiness={buildReadiness(base)} open={false} />,
    );
    expect(html).toContain('3 بند يحتاج إجراءً');
    expect(html).toContain('12 تحدٍّ منشور');
    expect(html).toContain('href="/admin/challenges"');
    expect(html).not.toContain('المسار مفتوح الآن');
  });

  it('يحذّر حين يكون المسار مفتوحًا مع وجود موانع', () => {
    const html = renderToStaticMarkup(<LaunchReadiness readiness={buildReadiness(base)} open />);
    expect(html).toContain('المسار مفتوح الآن رغم وجود بنود معلّقة');
  });

  it('بلا موانع: رسالة الجاهزية ولا تحذير ولو كان مفتوحًا', () => {
    const ready = buildReadiness({
      policiesApproved: true,
      sensitivePublished: 0,
      activePhraseContexts: ['welcome'],
      requiredPhraseContexts: ['welcome'],
    });
    const html = renderToStaticMarkup(<LaunchReadiness readiness={ready} open />);
    expect(html).toContain('لا موانع مسجّلة');
    expect(html).not.toContain('المسار مفتوح الآن');
  });
});
