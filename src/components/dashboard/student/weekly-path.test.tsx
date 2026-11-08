import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { PassportCard, WeeklyPathCard } from './index';

const challenge = {
  id: 'act-1',
  slot: 'challenge' as const,
  title: 'تحدي اليوم',
  body: null,
  done: false,
  assignmentId: 'as-1',
  prompt: 'ما أول خطوة عند الغضب؟',
  options: [
    { id: 'a', label: 'أتنفس بعمق' },
    { id: 'b', label: 'أصرخ' },
  ],
};

describe('WeeklyPathCard', () => {
  it('يوم بلا نشاط: بطاقة راحة وعبارة المرشد وتقدّم الهدف', () => {
    const html = renderToStaticMarkup(
      <WeeklyPathCard today={null} weekDone={1} goal={4} phrase="جلسة اليوم فرصة جديدة" />,
    );
    expect(html).toContain('لا نشاط جديد اليوم');
    expect(html).toContain('جلسة اليوم فرصة جديدة');
    expect(html).toContain('أنجزت 1 من 4 هذا الأسبوع');
  });

  it('تحدي الترتيب يعرض قائمة مواضع لكل خطوة بدل أزرار الاختيار', () => {
    const html = renderToStaticMarkup(
      <WeeklyPathCard
        today={{
          id: 'x',
          slot: 'challenge',
          title: 't',
          body: null,
          done: false,
          assignmentId: 'a1',
          prompt: 'رتّب خطوات الاعتذار',
          challengeType: 'sequence',
          options: [
            { id: 'a', label: 'أعترف بخطئي' },
            { id: 'b', label: 'أعتذر' },
            { id: 'c', label: 'أصلح ما أفسدت' },
          ],
        }}
        weekDone={0}
        goal={4}
        answerAction={() => {}}
      />,
    );
    expect(html).toContain('name="pos_a"');
    expect(html).toContain('name="pos_c"');
    expect(html).not.toContain('type="radio"');
    expect((html.match(/<select/g) ?? []).length).toBe(3);
  });

  it('التحدي العادي يبقى أزرار اختيار', () => {
    const html = renderToStaticMarkup(
      <WeeklyPathCard
        today={{
          id: 'x',
          slot: 'challenge',
          title: 't',
          body: null,
          done: false,
          assignmentId: 'a1',
          prompt: 'سؤال',
          challengeType: 'mcq',
          options: [
            { id: 'a', label: 'أ' },
            { id: 'b', label: 'ب' },
          ],
        }}
        weekDone={0}
        goal={4}
        answerAction={() => {}}
      />,
    );
    expect(html).toContain('type="radio"');
    expect(html).not.toContain('name="pos_');
  });

  it('الموسم الجاري يظهر باسمه ورسالته، وبلا موسم لا يظهر شيء', () => {
    const withSeason = renderToStaticMarkup(
      <WeeklyPathCard
        today={null}
        weekDone={0}
        goal={4}
        season={{ name: 'شهر رمضان', message: 'موسم خير وتجربة جديدة' }}
      />,
    );
    expect(withSeason).toContain('شهر رمضان');
    expect(withSeason).toContain('موسم خير وتجربة جديدة');
    const nameOnly = renderToStaticMarkup(
      <WeeklyPathCard
        today={null}
        weekDone={0}
        goal={4}
        season={{ name: 'العطلة', message: null }}
      />,
    );
    expect(nameOnly).toContain('العطلة');
    const none = renderToStaticMarkup(<WeeklyPathCard today={null} weekDone={0} goal={4} />);
    expect(none).not.toContain('role="note"');
  });

  it('تُنسب العبارة لاسم المرشد إن وُجد، وبدونه تظهر العبارة وحدها', () => {
    const named = renderToStaticMarkup(
      <WeeklyPathCard today={null} weekDone={0} goal={4} phrase="أهلًا بك" guideName="بوصلة" />,
    );
    expect(named).toContain('بوصلة: ');
    expect(named).toContain('أهلًا بك');
    const plain = renderToStaticMarkup(
      <WeeklyPathCard today={null} weekDone={0} goal={4} phrase="أهلًا بك" />,
    );
    expect(plain).not.toContain('بوصلة');
  });

  it('تحدٍّ: يعرض السؤال وخياراته ونموذج الإجابة', () => {
    const html = renderToStaticMarkup(
      <WeeklyPathCard today={challenge} weekDone={0} goal={4} answerAction={async () => {}} />,
    );
    expect(html).toContain('ما أول خطوة عند الغضب؟');
    expect(html).toContain('أتنفس بعمق');
    expect(html).toContain('إرسال الإجابة');
  });

  it('مهمة: زر واحد «جرّبتُها» بلا خيار سلبي، ومتممة تعرض الإشادة بلا زر', () => {
    const mission = {
      id: 'act-2',
      slot: 'mission' as const,
      title: 'مهمة',
      body: 'طبّق مع أسرتك',
      done: false,
    };
    const open = renderToStaticMarkup(
      <WeeklyPathCard today={mission} weekDone={0} goal={4} completeAction={async () => {}} />,
    );
    expect(open).toContain('طبّق مع أسرتك');
    expect(open).toContain('جرّبتُها');
    expect(open).not.toContain('لم أجرّبها');
    const done = renderToStaticMarkup(
      <WeeklyPathCard
        today={{ ...mission, done: true }}
        weekDone={1}
        goal={4}
        completeAction={async () => {}}
      />,
    );
    expect(done).toContain('أتممت هذا النشاط');
    expect(done).not.toContain('جرّبتُها');
  });

  it('تمهيد: زر «قرأتُ ذلك». ما فات داخل المهلة يظهر تحت «ما زال متاحًا لك» بمعرّفات فريدة', () => {
    const preview = {
      id: 'act-3',
      slot: 'preview' as const,
      title: 'تمهيد',
      body: 'جلستك القادمة بعنوان كذا',
      done: false,
    };
    const html = renderToStaticMarkup(
      <WeeklyPathCard
        today={preview}
        earlier={[challenge, { ...challenge, id: 'act-4', assignmentId: 'as-2' }]}
        weekDone={2}
        goal={4}
        completeAction={async () => {}}
        answerAction={async () => {}}
      />,
    );
    expect(html).toContain('قرأتُ ذلك');
    expect(html).toContain('ما زال متاحًا لك');
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('بلوغ الهدف يظهر نصًا', () => {
    const html = renderToStaticMarkup(<WeeklyPathCard today={null} weekDone={4} goal={4} />);
    expect(html).toContain('حققت هدف هذا الأسبوع');
  });
});

describe('PassportCard', () => {
  it('بلا جواز: رسالة مناسبة', () => {
    expect(renderToStaticMarkup(<PassportCard passport={null} />)).toContain('بعد حضور أول جلسة');
  });

  it('يعرض المستوى والأختام والتقدّم والمستوى التالي والمحاور', () => {
    const html = renderToStaticMarkup(
      <PassportCard
        passport={{
          stamps: 3,
          planSessions: 12,
          percent: 25,
          levelName: 'صاعد',
          levelIndex: 3,
          levelCount: 6,
          nextLevelName: 'مبادر',
          nextLevelPercent: 45,
          byDomain: [{ label: 'اجتماعي', stamps: 2 }],
        }}
      />,
    );
    expect(html).toContain('صاعد');
    expect(html).toContain('3 من 12 ختمًا');
    expect(html).toContain('aria-valuenow="25"');
    expect(html).toContain('مبادر');
    expect(html).toContain('اجتماعي: 2');
  });

  it('أعلى مستوى: لا مستوى تاليًا', () => {
    const html = renderToStaticMarkup(
      <PassportCard
        passport={{
          stamps: 12,
          planSessions: 12,
          percent: 100,
          levelName: 'رائد',
          levelIndex: 6,
          levelCount: 6,
          nextLevelName: null,
          nextLevelPercent: null,
          byDomain: [],
        }}
      />,
    );
    expect(html).toContain('أعلى مستوى');
  });
});
