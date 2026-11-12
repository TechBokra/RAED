import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { TodaySessionCard } from './TodaySessionCard';

const base = {
  id: 's1',
  childFirstName: 'سلمى',
  childAge: 7,
  position: 3,
  title: 'مشاعري',
  goal: '',
  activity: '',
  when: 'الخميس 4 م',
};

describe('TodaySessionCard', () => {
  it('يعرض الهدف والنشاط حين يوجدان وروابط التحضير والجلسة', () => {
    const html = renderToStaticMarkup(
      <TodaySessionCard {...base} goal="تسمية المشاعر" activity="لعبة الوجوه" />,
    );
    expect(html).toContain('سلمى');
    expect(html).toContain('تسمية المشاعر');
    expect(html).toContain('لعبة الوجوه');
    expect(html).toContain('href="/instructor/sessions/s1"');
    expect(html).toContain('href="/session/s1"');
  });

  it('بلا هدف ولا نشاط: لا قسم فارغ ولا نص مختلق', () => {
    const html = renderToStaticMarkup(<TodaySessionCard {...base} />);
    expect(html).not.toContain('هدف الجلسة');
    expect(html).not.toContain('النشاط الأساسي');
  });

  it('العمر المجهول لا يُعرض', () => {
    const html = renderToStaticMarkup(<TodaySessionCard {...base} childAge={null} />);
    expect(html).not.toContain('سنوات');
  });
});
