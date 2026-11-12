import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Mascot, type MascotPose } from './Mascot';

const POSES: MascotPose[] = ['welcome', 'point', 'celebrate', 'think', 'rest'];

describe('Mascot', () => {
  it('زخرفة مخفية عن قارئ الشاشة افتراضيًا', () => {
    const html = renderToStaticMarkup(<Mascot />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
  });

  it('مع label تصير صورة موصوفة لقارئ الشاشة ولا تُخفى', () => {
    const html = renderToStaticMarkup(<Mascot label="بوصلة تلوّح لك" />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="بوصلة تلوّح لك"');
    expect(html).not.toContain('aria-hidden');
  });

  it('كل وضعية ترسم رسمًا مختلفًا، وتحمل اسم وضعيتها', () => {
    const rendered = POSES.map((pose) => renderToStaticMarkup(<Mascot pose={pose} />));
    expect(new Set(rendered).size).toBe(POSES.length);
    POSES.forEach((pose, i) => expect(rendered[i]).toContain(`data-mascot-pose="${pose}"`));
  });

  it('المقاسات الثلاثة تُترجَم لأبعاد ثابتة (لا قفزة تخطيط)', () => {
    expect(renderToStaticMarkup(<Mascot size="sm" />)).toContain('width="64"');
    expect(renderToStaticMarkup(<Mascot size="md" />)).toContain('width="112"');
    expect(renderToStaticMarkup(<Mascot size="lg" />)).toContain('width="168"');
  });

  it('رسم متّجهي خالص: لا صور نقطية ولا موارد خارجية (ADR 0021)', () => {
    for (const pose of POSES) {
      const html = renderToStaticMarkup(<Mascot pose={pose} />);
      expect(html).not.toMatch(/<image\b|<img\b|href=|data:image|url\(/);
    }
  });

  it('حجم الرسم صغير (لا يثقل الصفحة)', () => {
    for (const pose of POSES) {
      expect(renderToStaticMarkup(<Mascot pose={pose} />).length).toBeLessThan(6000);
    }
  });
});
