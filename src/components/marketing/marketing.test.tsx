import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { PublicPlan } from '@/data/public-plans';

import { HomePlansTeaser } from './HomePlansTeaser';
import { PlanExplorer } from './PlanExplorer';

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
      { position: 1, domain: 'psychological', title: 'جلسة أولى' },
      { position: 2, domain: 'social', title: 'جلسة ثانية' },
      { position: 3, domain: 'religious', title: 'جلسة ثالثة' },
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
    expect(html).toContain('«جلسة أولى»');
    expect(html).toContain('عناوين الجلسات');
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

  it('بلا منهج محمَّل: يعرض الباقة بلا ادعاء تغطية ولا قائمة عناوين', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer plans={[plan({})]} outlines={{}} images={images} />,
    );
    expect(html).toContain('خطة اختبار');
    expect(html).not.toContain('عناوين الجلسات');
    expect(html).not.toContain('تغطي');
  });

  it('تبويبات الفئات تظهر عند وجود أكثر من فئة', () => {
    const html = renderToStaticMarkup(
      <PlanExplorer
        plans={[plan({ id: 'a', ageBand: '6-9' }), plan({ id: 'b', ageBand: '10-12' })]}
        outlines={{}}
        images={images}
      />,
    );
    expect(html).toContain('اختر الفئة العمرية');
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
