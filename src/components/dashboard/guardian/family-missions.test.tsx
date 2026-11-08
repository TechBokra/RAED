import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { FamilyMissionsCard } from './FamilyMissionsCard';

describe('FamilyMissionsCard', () => {
  it('يعرض نص المهمة والعدّ لطفل صغير، والعدّ مع عبارة الخصوصية لمراهق', () => {
    const html = renderToStaticMarkup(
      <FamilyMissionsCard
        goal={4}
        items={[
          {
            childId: 'a',
            childName: 'سلمى',
            missionText: 'ابحث عن 3 نِعَم',
            missionDone: false,
            done: 1,
          },
          { childId: 'b', childName: 'يوسف', missionText: null, missionDone: false, done: 3 },
        ]}
      />,
    );
    expect(html).toContain('ابحث عن 3 نِعَم');
    expect(html).toContain('أنجز 1 من 4 أنشطة هذا الأسبوع');
    expect(html).toContain('أنجز 3 من 4 أنشطة هذا الأسبوع');
    expect(html).toContain('تفاصيل أنشطته خاصة به');
    expect(html.match(/مهمة الأسبوع<\/p>/g)?.length).toBe(1);
  });

  it('المهمة المنجزة تظهر بعلامة الإتمام، ولا يظهر شيء بلا أبناء', () => {
    const done = renderToStaticMarkup(
      <FamilyMissionsCard
        goal={4}
        items={[
          { childId: 'a', childName: 'سلمى', missionText: 'مهمة', missionDone: true, done: 2 },
        ]}
      />,
    );
    expect(done).toContain('جرّبها هذا الأسبوع');
    expect(renderToStaticMarkup(<FamilyMissionsCard goal={4} items={[]} />)).toBe('');
  });
});
