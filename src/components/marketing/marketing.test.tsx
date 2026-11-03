import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import type { PublicPlan } from '@/data/public-plans';

import { HomePlansTeaser } from './HomePlansTeaser';
import { PlanCards } from './PlanCards';

// بيانات اختبار صريحة داخل الاختبار فقط (ليست بيانات منتج).
const plan = (over: Partial<PublicPlan>): PublicPlan => ({
  id: 'p1',
  name: 'خطة اختبار',
  programName: 'برنامج اختبار',
  ageBand: '6-9',
  sessionsCount: 10,
  durationMonths: 3,
  priceTotal: 1000,
  ...over,
});

describe('PlanCards', () => {
  it('يعرض السعر الإجمالي وسعر الجلسة المحسوب', () => {
    const html = renderToStaticMarkup(<PlanCards plans={[plan({})]} />);
    expect(html).toContain('خطة اختبار');
    expect(html).toContain('بمعدل');
    expect(html).not.toContain('الأقل تكلفة للجلسة');
  });

  it('يضع شارة «الأقل تكلفة» على الخطة الأرخص للجلسة فقط', () => {
    const html = renderToStaticMarkup(
      <PlanCards
        plans={[
          plan({ id: 'a', name: 'قصيرة', sessionsCount: 10, priceTotal: 1000 }),
          plan({ id: 'b', name: 'طويلة', sessionsCount: 30, priceTotal: 2400 }),
        ]}
      />,
    );
    expect(html.match(/الأقل تكلفة للجلسة/g)).toHaveLength(1);
    expect(html.indexOf('الأقل تكلفة للجلسة')).toBeGreaterThan(html.indexOf('قصيرة'));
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
