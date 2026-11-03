import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { PointsSummary, BadgeGallery, DailyChallengeCard, NextSessionCard } from './index';

describe('PointsSummary', () => {
  it('يعرض القيمة الافتراضية صفر عند عدم تمرير props', () => {
    const html = renderToStaticMarkup(<PointsSummary />);
    expect(html).toContain('إجمالي النقاط');
    expect(html).toContain('0');
    expect(html).toContain('عدد الشارات المكتسبة');
  });

  it('يعرض النقاط وعدد الشارات الممررة', () => {
    const html = renderToStaticMarkup(<PointsSummary points={120} badgesCount={4} />);
    expect(html).toContain('120');
    expect(html).toContain('4');
  });
});

describe('BadgeGallery', () => {
  it('يعرض حالة فارغة صريحة «لا شارات بعد» عند غياب الشارات', () => {
    const emptyHtml = renderToStaticMarkup(<BadgeGallery badges={[]} />);
    expect(emptyHtml).toContain('لا شارات بعد');

    const nullHtml = renderToStaticMarkup(<BadgeGallery badges={null} />);
    expect(nullHtml).toContain('لا شارات بعد');
  });

  it('يعرض الشارات المكتسبة وغير المكتسبة مع الوسم النصي الباهت', () => {
    const html = renderToStaticMarkup(
      <BadgeGallery
        badges={[
          {
            id: 'b1',
            name: 'بطل المبادرة',
            description: 'إتمام أول ٥ تحديات',
            earned: true,
            awardedAt: '2026-11-01T12:00:00Z',
          },
          {
            id: 'b2',
            name: 'المحاور الذكي',
            description: 'المشاركة الفعالة في الجلسات',
            earned: false,
          },
        ]}
      />,
    );

    expect(html).toContain('بطل المبادرة');
    expect(html).toContain('المحاور الذكي');
    expect(html).toContain('لم تُكتسب بعد');
    expect(html).toContain('بتوقيت القاهرة');
  });
});

describe('DailyChallengeCard', () => {
  it('يعرض حالة فارغة «لا تحدي اليوم بعد» عند غياب البيانات', () => {
    const html = renderToStaticMarkup(<DailyChallengeCard />);
    expect(html).toContain('لا تحدي اليوم بعد');
  });

  it('يعرض التحدي والخيارات ونموذج الإرسال بمدخلات راديو واسم assignmentId المخفي', () => {
    const html = renderToStaticMarkup(
      <DailyChallengeCard
        assignmentId="ch-101"
        prompt="ماذا تفعل عندما ترى صديقك بحاجة لمساعدة؟"
        options={[
          { id: 'opt-1', label: 'أبادر بسؤاله ومساعدته فوراً' },
          { id: 'opt-2', label: 'أنتظر حتى يطلب هو المساعدة' },
        ]}
      />,
    );

    expect(html).toContain('name="assignmentId"');
    expect(html).toContain('value="ch-101"');
    expect(html).toContain('type="radio"');
    expect(html).toContain('name="choice"');
    expect(html).toContain('opt-1');
    expect(html).toContain('opt-2');
    expect(html).toContain('إرسال الإجابة');
  });

  it('يعرض رسالة التعزيز الإيجابي ويعطّل الخيارات عند إتمام التحدي', () => {
    const html = renderToStaticMarkup(
      <DailyChallengeCard
        assignmentId="ch-101"
        prompt="ماذا تفعل عندما ترى صديقك بحاجة لمساعدة؟"
        options={[{ id: 'opt-1', label: 'أبادر بمساعدته' }]}
        answered={true}
      />,
    );

    expect(html).toContain('أحسنت! أتممت تحدي اليوم');
    expect(html).toContain('disabled=""');
    expect(html).not.toContain('إرسال الإجابة');
  });
});

describe('NextSessionCard', () => {
  it('يعرض حالة فارغة «لا جلسات مجدولة بعد» عند غياب الجلسة', () => {
    const html = renderToStaticMarkup(<NextSessionCard session={null} />);
    expect(html).toContain('لا جلسات مجدولة بعد');
  });

  it('يعرض موعد الجلسة بتوقيت القاهرة وزر الانضمام المعطّل بنص صريح', () => {
    const html = renderToStaticMarkup(
      <NextSessionCard
        session={{
          id: 'sess-1',
          scheduledAt: '2026-11-10T14:00:00Z',
          instructorName: 'أحمد',
        }}
      />,
    );

    expect(html).toContain('بتوقيت القاهرة');
    expect(html).toContain('المدرب: أحمد');
    expect(html).toContain('الغرفة تُفتح قبل الموعد');
    expect(html).toContain('disabled=""');
  });
});
