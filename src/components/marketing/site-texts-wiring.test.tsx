import { readFileSync } from 'node:fs';

import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/site/SlotImage', () => ({ SlotImage: () => null }));
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({}) }));
vi.mock('next/image', () => ({ default: () => null }));

import { AssessmentJourneySection } from '@/components/marketing/AssessmentJourneySection';
import { DualInteractionSection } from '@/components/marketing/DualInteractionSection';
import { ExpansionSection } from '@/components/marketing/ExpansionSection';
import { FoundationsSection } from '@/components/marketing/FoundationsSection';
import { PillarsSection } from '@/components/marketing/PillarsSection';
import { QualityAndCoachesSection } from '@/components/marketing/QualityAndCoachesSection';
import { Footer } from '@/components/site/Footer';
import { Navbar } from '@/components/site/Navbar';
import { MARKETING_SLOTS } from '@/lib/site-texts/marketing';
import { DEFAULT_TEXTS, makeTexts, textsFor } from '@/lib/site-texts/resolve';

/** كل بادئة من بادئات الأقسام العميقة ← الملف الذي يعرضها. */
const FILES: Record<string, string> = {
  'how.': 'src/app/how-it-works/page.tsx',
  'trainer.': 'src/app/become-a-trainer/page.tsx',
  'foundations.': 'src/components/marketing/FoundationsSection.tsx',
  'quality.': 'src/components/marketing/QualityAndCoachesSection.tsx',
  'expansion.': 'src/components/marketing/ExpansionSection.tsx',
  'pillars-detail.': 'src/components/marketing/PillarsSection.tsx',
  'dual.': 'src/components/marketing/DualInteractionSection.tsx',
  'journey.': 'src/components/marketing/AssessmentJourneySection.tsx',
  'nav.': 'src/components/site/Navbar.tsx',
  'footer.': 'src/components/site/Footer.tsx',
};

const used = (file: string): Set<string> =>
  new Set(
    [...readFileSync(file, 'utf8').matchAll(/\bt\('([a-z0-9.-]+)'\)/g)].map((m) => m[1] ?? ''),
  );

describe('ربط مواضع الأقسام العميقة بمكوّناتها', () => {
  it.each(Object.entries(FILES))(
    'كل موضع «%s» مستعمل في %s، ولا مفتاح مستعمل بلا تسجيل',
    (prefix, file) => {
      const registered = new Set<string>(
        MARKETING_SLOTS.map((s) => s.key).filter((k) => k.startsWith(prefix)),
      );
      const inFile = new Set([...used(file)].filter((k) => k.startsWith(prefix)));
      expect(registered.size).toBeGreaterThan(10);
      expect([...registered].filter((k) => !inFile.has(k))).toEqual([]);
      expect([...inFile].filter((k) => !registered.has(k))).toEqual([]);
    },
  );

  it('لا مفتاح عام (غير مسجَّل) في هذه الملفات', () => {
    const all = new Set<string>(MARKETING_SLOTS.map((s) => s.key));
    for (const file of Object.values(FILES))
      expect(
        [...used(file)].filter((k) => !all.has(k)),
        file,
      ).toEqual([]);
  });
});

const render = (n: ReactNode) => renderToStaticMarkup(<>{n}</>);

describe('النص المعدَّل يظهر في الصفحة', () => {
  const edit = (key: string) => makeTexts(new Map([[key, `«معدَّل:${key}»`]]));

  it('مكوّنات الخادم', () => {
    const cases: Array<[string, (t: ReturnType<typeof edit>) => ReactNode]> = [
      ['foundations.core-values.1.title', (t) => <FoundationsSection t={t} />],
      ['quality.s1.title1', (t) => <QualityAndCoachesSection t={t} />],
      ['expansion.s1.title1', (t) => <ExpansionSection t={t} />],
    ];
    for (const [key, el] of cases) {
      const real = MARKETING_SLOTS.find((s) => s.key === key);
      expect(real, key).toBeDefined();
      expect(render(el(edit(key)))).toContain(`«معدَّل:${key}»`);
    }
  });

  it('التذييل يعرض النص المعدَّل', () => {
    const key = 'footer.top.title1';
    expect(render(<Footer supportEmail="a@b.test" t={edit(key)} />)).toContain(`«معدَّل:${key}»`);
  });

  it('مكوّنات المتصفح تستقبل حقيبة نصوص جاهزة', () => {
    const cases: Array<[string, string, (bag: Record<string, string>) => ReactNode]> = [
      ['pillars-detail.', 'pillars-detail.pillars.1.name', (b) => <PillarsSection texts={b} />],
      ['dual.', 'dual.s1.title1', (b) => <DualInteractionSection texts={b} />],
      ['nav.', 'nav.all-links.1.label', (b) => <Navbar texts={b} />],
      ['journey.', 'journey.s1.title1', (b) => <AssessmentJourneySection texts={b} />],
    ];
    for (const [prefix, key, el] of cases) {
      const bag = { ...textsFor(DEFAULT_TEXTS, prefix), [key]: `«معدَّل:${key}»` };
      expect(Object.keys(bag).length).toBeGreaterThan(10);
      expect(render(el(bag))).toContain(`«معدَّل:${key}»`);
    }
  });

  it('الحقيبة الافتراضية تُظهر كل نص ظاهر (لا فراغات)', () => {
    const html = render(<PillarsSection texts={textsFor(DEFAULT_TEXTS, 'pillars-detail.')} />);
    expect(html).toContain(DEFAULT_TEXTS('pillars-detail.pillars.1.name'));
  });
});
