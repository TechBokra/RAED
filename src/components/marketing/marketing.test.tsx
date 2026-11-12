import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import type { PublicPlan } from '@/data/commerce/public-plans';
import type { OfferingCardData } from '@/lib/offerings/types';

// نموذج الاهتمام يستورد إجراء خادم؛ لا حاجة له في رسم الكتالوج ساكنًا.
vi.mock('@/components/forms/OfferingInterestSlot', () => ({ OfferingInterestSlot: () => null }));
vi.mock('@/components/site/SlotImage', () => ({ SlotImage: () => null }));
vi.mock('@/components/marketing/WorkshopSessionsSlot', () => ({
  WorkshopSessionsSlot: () => null,
}));

import { HeroSection } from '@/components/marketing/HeroSection';
import { makeTexts } from '@/lib/site-texts/resolve';

import { HomePlansTeaser } from './HomePlansTeaser';
import { PlanExplorer } from './PlanExplorer';
import { WorkshopCatalog } from './WorkshopCatalog';

// بيانات اختبار صريحة داخل الاختبار فقط (ليست بيانات منتج).
const plan = (over: Partial<PublicPlan>): PublicPlan => ({
  id: 'p1',
  name: 'خطة اختبار',
  programId: 'p1',
  programName: 'برنامج اختبار',
  ageBand: '6-9',
  sessionsCount: 10,
  durationMonths: 3,
  priceTotal: 1000,
  ...over,
});

describe('PlanExplorer', () => {
  const images = [<i key="a" />, <i key="b" />, <i key="c" />] as const;
  const outline = {
    prog: [
      { position: 1, domain: 'psychological' },
      { position: 2, domain: 'social' },
      { position: 3, domain: 'religious' },
    ],
  };

  it('يعرض السعر وسعر الجلسة والوصف المبني على المنهج', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer
        plans={[plan({ programId: 'prog', sessionsCount: 2, priceTotal: 1000 })]}
        outlines={outline}
        images={images}
      />,
    );
    expect(html).toContain('خطة اختبار');
    expect(html).toContain('بمعدل');
    expect(html).toContain('ماذا يستفيد طفلك');
    expect(html).toContain('النفسي:');
    expect(html).not.toContain('عناوين الجلسات');
    expect(html).not.toContain('الأقل تكلفة للجلسة');
  });

  it('شارة «الأقل تكلفة» على الأرخص للجلسة فقط، والتوفير محسوب', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer
        plans={[
          plan({ id: 'a', name: 'قصيرة', programId: 'prog', sessionsCount: 1, priceTotal: 1000 }),
          plan({ id: 'b', name: 'طويلة', programId: 'prog', sessionsCount: 3, priceTotal: 2400 }),
        ]}
        outlines={outline}
        images={images}
      />,
    );
    expect(html.match(/الأقل تكلفة للجلسة/g)).toHaveLength(1);
    expect(html).toContain('توفير');
  });

  it('بلا منهج محمَّل: يعرض الباقة بلا ادعاء تغطية ولا فوائد', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer plans={[plan({})]} outlines={{}} images={images} />,
    );
    expect(html).toContain('خطة اختبار');
    expect(html).not.toContain('ماذا يستفيد طفلك');
    expect(html).not.toContain('تغطي');
  });

  it('تبويبات العمر: أقل من 15 / 15 فأكثر فقط، ولا فئات عمرية', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer
        plans={[plan({ id: 'a', ageBand: '6-9' }), plan({ id: 'b', ageBand: '16-18' })]}
        outlines={{}}
        images={images}
      />,
    );
    expect(html).toContain('اختر ما يناسب عمر طفلك');
    expect(html).toContain('أقل من 15 سنة');
    expect(html).toContain('15 سنة فأكثر');
    expect(html).not.toContain('10-12');
  });
});

describe('HomePlansTeaser', () => {
  it('بلا خطط مفعّلة: رسالة «قريبًا» صادقة بلا أي سعر', () => {
    const html = renderToStaticMarkup(<HomePlansTeaser plans={[]} />);
    expect(html).toContain('يفتح قريبًا');
    expect(html).not.toContain('جنيه');
  });

  it('عند فشل التحميل: لا يدّعي أن الباب «يفتح قريبًا»', () => {
    const html = renderToStaticMarkup(<HomePlansTeaser plans={null} />);
    expect(html).not.toContain('يفتح قريبًا');
  });

  it('مع خطط: يعرض أقل سعر للجلسة من البيانات', () => {
    const html = renderToStaticMarkup(
      <HomePlansTeaser plans={[plan({ sessionsCount: 10, priceTotal: 1000 })]} />,
    );
    expect(html).toContain('جنيه');
    expect(html).toContain('شاهد الباقات');
  });
});

describe('WorkshopCatalog', () => {
  const offering = (over: Partial<OfferingCardData>): OfferingCardData => ({
    id: 'o1',
    kind: 'workshop',
    title: 'ورشة اختبار',
    domain: 'psychological',
    category: null,
    ageMin: 6,
    ageMax: 9,
    audience: null,
    goal: null,
    description: 'وصف الورشة',
    topics: [],
    activities: [],
    durationNote: '60 دقيقة',
    notes: null,
    ...over,
  });
  const headers = { psychological: <i key="p" />, _other: <i key="o" /> };
  const tabTexts = {
    workshop: { label: 'ورش', lead: 'تمهيد الورش' },
    consultation: { label: 'خدمات استشارية', lead: 'تمهيد الاستشارات' },
  };

  it('يعرض المجموعات والعدد وشرائح التصفية للموجود فقط', () => {
    const html = renderToStaticMarkup(
      <WorkshopCatalog
        offerings={[
          offering({}),
          offering({ id: 'o2', kind: 'consultation', domain: null, ageMin: null, ageMax: null }),
        ]}
        headerImages={headers}
        tabTexts={tabTexts}
      />,
    );
    expect(html).toContain('المحور نفسي');
    expect(html).toContain('وصف الورشة');
    expect(html).toContain('60 دقيقة');
    expect(html).toContain('عمر طفلك');
    expect(html).not.toContain('المحور اجتماعي');
  });

  it('الخدمات الاستشارية في تبويب مستقل: لا تظهر مع الورش ولا يظهر عمر الطفل فيها', () => {
    const html = renderToStaticMarkup(
      <WorkshopCatalog
        offerings={[
          offering({}),
          offering({
            id: 'o2',
            kind: 'consultation',
            title: 'استشارة أسرية',
            domain: null,
            ageMin: null,
            ageMax: null,
          }),
        ]}
        headerImages={headers}
        tabTexts={tabTexts}
      />,
    );
    expect(html).toContain('role="tablist"');
    expect(html).toContain('خدمات استشارية');
    expect(html).toContain('تمهيد الورش');
    expect(html).toContain('ورشة اختبار');
    expect(html).not.toContain('استشارة أسرية');
    expect(html).not.toContain('تمهيد الاستشارات');
  });

  it('بلا خدمات استشارية لا يُرسم شريط التبويبات', () => {
    const html = renderToStaticMarkup(
      <WorkshopCatalog offerings={[offering({})]} headerImages={headers} tabTexts={tabTexts} />,
    );
    expect(html).not.toContain('role="tablist"');
  });

  it('لا يرسم نموذج الاهتمام قبل الضغط (لا 77 نموذجًا في الصفحة)', () => {
    const html = renderToStaticMarkup(
      <WorkshopCatalog offerings={[offering({})]} headerImages={headers} tabTexts={tabTexts} />,
    );
    expect(html).toContain('سجّل اهتمامك');
    expect(html).not.toContain('سجّل الدخول');
  });
});

describe('النصوص المُدارة في الرئيسية', () => {
  it('تظهر النصوص المعدَّلة المنشورة وتبقى الافتراضية لما عداها', () => {
    const t = makeTexts(new Map([['home.hero.title', 'عنوان مُعدَّل']]));
    const html = renderToStaticMarkup(<HeroSection t={t} />);
    expect(html).toContain('عنوان مُعدَّل');
    expect(html).toContain('الباقات والأسعار');
  });

  it('رمز السعر يُستبدل بقيمة مُبرَزة داخل نص الباقات المعدَّل', () => {
    const t = makeTexts(new Map([['home.plans.with-price', 'ابتداءً من {{price}} للجلسة.']]));
    const html = renderToStaticMarkup(<HomePlansTeaser plans={[plan({})]} t={t} />);
    expect(html).toMatch(/ابتداءً من <strong[^>]*>.*<\/strong> للجلسة\./);
    expect(html).not.toContain('{{price}}');
  });
});
