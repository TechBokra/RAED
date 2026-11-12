import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { TodayHero } from './index';

describe('TodayHero', () => {
  it('تحية باسم الطفل والسطر الفرعي كما مُرِّر', () => {
    const html = renderToStaticMarkup(
      <TodayHero firstName="سلمى" tone="kid" subtitle="هذا نشاطك لليوم." />,
    );
    expect(html).toContain('أهلًا يا سلمى');
    expect(html).toContain('هذا نشاطك لليوم.');
  });

  it('6–9: شخصية كبيرة؛ من 10 فأكثر: شخصية صغيرة هادئة', () => {
    const kid = renderToStaticMarkup(<TodayHero firstName="س" tone="kid" subtitle="." />);
    const teen = renderToStaticMarkup(<TodayHero firstName="س" tone="teen" subtitle="." />);
    expect(kid).toContain('width="112"');
    expect(teen).toContain('width="64"');
  });

  it('الاحتفال يتبع الحالة: ترحيب افتراضيًا واحتفال عند الإنجاز', () => {
    const idle = renderToStaticMarkup(<TodayHero firstName="س" tone="kid" subtitle="." />);
    const done = renderToStaticMarkup(
      <TodayHero firstName="س" tone="kid" subtitle="." celebrating />,
    );
    expect(idle).toContain('data-mascot-pose="welcome"');
    expect(done).toContain('data-mascot-pose="celebrate"');
  });

  it('العنوان الرئيسي واحد في الصفحة ويسمّي القسم', () => {
    const html = renderToStaticMarkup(<TodayHero firstName="س" tone="kid" subtitle="." />);
    expect((html.match(/<h1/g) ?? []).length).toBe(1);
    expect(html).toContain('aria-labelledby="today-hero-heading"');
  });
});
