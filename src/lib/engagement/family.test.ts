import { describe, expect, it } from 'vitest';

import { buildFamilyMissionViews, parentSeesActivityText } from './family';

const acts = (childId: string) => [
  { childId, slot: 'challenge', status: 'done', body: null },
  { childId, slot: 'mission', status: 'pending', body: '  ابحث عن 3 نِعَم  ' },
  { childId, slot: 'preview', status: 'done', body: 'نص التمهيد' },
];

describe('مهام الأسرة', () => {
  it('ولي أمر 6–9 و10–12 يرى نص المهمة، و13–18 لا يرى', () => {
    expect(parentSeesActivityText('6-9')).toBe(true);
    expect(parentSeesActivityText('10-12')).toBe(true);
    expect(parentSeesActivityText('13-15')).toBe(false);
    expect(parentSeesActivityText('16-18')).toBe(false);
    expect(parentSeesActivityText(null)).toBe(false);
  });

  it('النص مقصوص ومعه العدّ وحالة المهمة لفئة 6–12', () => {
    const [v] = buildFamilyMissionViews([{ id: 'a', name: 'سلمى', band: '6-9' }], acts('a'));
    expect(v).toMatchObject({ missionText: 'ابحث عن 3 نِعَم', missionDone: false, done: 2 });
  });

  it('المراهق: العدّ فقط ولا نص أبدًا، ومثله من بلا فئة معروفة', () => {
    const views = buildFamilyMissionViews(
      [
        { id: 'a', name: 'أ', band: '13-15' },
        { id: 'b', name: 'ب', band: '16-18' },
        { id: 'c', name: 'ج', band: null },
      ],
      [...acts('a'), ...acts('b'), ...acts('c')],
    );
    for (const v of views) {
      expect(v.missionText).toBeNull();
      expect(v.done).toBe(2);
    }
    expect(JSON.stringify(views)).not.toContain('نِعَم');
    expect(JSON.stringify(views)).not.toContain('نص التمهيد');
  });

  it('لا تختلط أنشطة الإخوة، وطفل بلا نشاط يعطي صفرًا', () => {
    const views = buildFamilyMissionViews(
      [
        { id: 'a', name: 'أ', band: '10-12' },
        { id: 'b', name: 'ب', band: '10-12' },
      ],
      acts('a'),
    );
    expect(views[0]?.missionText).toBe('ابحث عن 3 نِعَم');
    expect(views[1]).toMatchObject({ missionText: null, missionDone: false, done: 0 });
  });

  it('المهمة المنجزة تُعلَّم منجزة', () => {
    const [v] = buildFamilyMissionViews(
      [{ id: 'a', name: 'أ', band: '6-9' }],
      [{ childId: 'a', slot: 'mission', status: 'done', body: 'مهمة' }],
    );
    expect(v).toMatchObject({ missionText: 'مهمة', missionDone: true, done: 1 });
  });
});
