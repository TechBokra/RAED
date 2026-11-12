import { describe, expect, it } from 'vitest';

import { buildDigest, type DigestEnrollment } from './guardian-digest';

const formatWhen = (iso: string) => `في ${iso}`;
const enr = (over: Partial<DigestEnrollment> = {}): DigestEnrollment => ({
  id: 'e1',
  childName: 'سلمى',
  status: 'active',
  nextSessionAt: null,
  nextSessionId: null,
  ...over,
});
const report = {
  sessionDate: '2026-11-10',
  attended: true,
  skill: 'التعبير عن المشاعر',
  homeRecommendation: 'اسأليها عن أجمل لحظة في يومها',
};

describe('buildDigest', () => {
  it('بلا اشتراك ولا تقرير: لا شيء (لا نخترع نشرة)', () => {
    expect(buildDigest({ enrollments: [], latestReport: null, formatWhen })).toEqual([]);
  });

  it('اشتراك فعّال بجلسة قادمة وتقرير: الجلسة ثم ما تعلّمه ثم شيء البيت', () => {
    const items = buildDigest({
      enrollments: [enr({ nextSessionAt: '2026-11-15T15:00:00Z', nextSessionId: 's1' })],
      latestReport: report,
      formatWhen,
    });
    expect(items.map((i) => i.key)).toEqual(['next', 'learned', 'home']);
    expect(items[0]).toMatchObject({ text: 'سلمى: في 2026-11-15T15:00:00Z', href: '/session/s1' });
    expect(items[1]?.text).toBe('التعبير عن المشاعر');
    expect(items[2]?.text).toBe('اسأليها عن أجمل لحظة في يومها');
  });

  it('بلا جلسة محجوزة: يقول ذلك بصدق ويشير لصفحة الجلسات', () => {
    const [item] = buildDigest({ enrollments: [enr()], latestReport: null, formatWhen });
    expect(item).toMatchObject({ key: 'next', href: '/account/sessions' });
    expect(item?.text).toContain('لا جلسة قادمة محجوزة');
  });

  it('الدفع المعلّق يظهر أولًا ولا تظهر جلسة قادمة لاشتراك لم يبدأ', () => {
    const items = buildDigest({
      enrollments: [enr({ status: 'pending_payment' }), enr({ id: 'e2', childName: 'يوسف' })],
      latestReport: null,
      formatWhen,
    });
    expect(items.map((i) => i.key)).toEqual(['pay', 'next']);
    expect(items[0]?.href).toBe('/account/enrollments/e1');
    expect(items[1]?.text).toContain('يوسف');
  });

  it('إيصال قيد المراجعة يُوصَف كما هو', () => {
    const [item] = buildDigest({
      enrollments: [enr({ status: 'awaiting_verification' })],
      latestReport: null,
      formatWhen,
    });
    expect(item?.text).toContain('قيد المراجعة');
  });

  it('الغياب لا يُجمَّل ولا تُعرض توصية بيت', () => {
    const items = buildDigest({
      enrollments: [],
      latestReport: { ...report, attended: false },
      formatWhen,
    });
    expect(items.map((i) => i.key)).toEqual(['learned']);
    expect(items[0]?.text).toContain('لم تُحضَر');
  });

  it('الملغى والمكتمل يُتجاهلان', () => {
    expect(
      buildDigest({
        enrollments: [enr({ status: 'cancelled' }), enr({ status: 'completed' })],
        latestReport: null,
        formatWhen,
      }),
    ).toEqual([]);
  });

  it('توصية بيت فارغة لا تظهر', () => {
    const items = buildDigest({
      enrollments: [],
      latestReport: { ...report, homeRecommendation: '  ' },
      formatWhen,
    });
    expect(items.map((i) => i.key)).toEqual(['learned']);
  });
});
