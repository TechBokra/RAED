import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { JoinSessionButton } from './JoinSessionButton';
import { SessionReportForm } from './SessionReportForm';
import { SessionsList } from './SessionsList';

describe('JoinSessionButton', () => {
  it('يعرض زر معطّل بشكل دائم مع نص صريح «الغرفة تُفتح قبل الموعد»', () => {
    const html = renderToStaticMarkup(createElement(JoinSessionButton));
    expect(html).toContain('الغرفة تُفتح قبل الموعد');
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-disabled="true"');
  });
});

describe('SessionsList', () => {
  it('يعرض الحالة الفارغة «لا جلسات مجدولة بعد» عند عدم وجود جلسات', () => {
    const emptyHtml = renderToStaticMarkup(createElement(SessionsList, { sessions: [] }));
    expect(emptyHtml).toContain('لا جلسات مجدولة بعد');

    const nullHtml = renderToStaticMarkup(createElement(SessionsList, { sessions: null }));
    expect(nullHtml).toContain('لا جلسات مجدولة بعد');
  });

  it('يعرض اسم الطفل الأول فقط والفئة العمرية ورقم وعنوان الجلسة وتوقيت القاهرة', () => {
    const html = renderToStaticMarkup(
      createElement(SessionsList, {
        sessions: [
          {
            id: 'sess-1',
            childFirstName: 'زياد',
            ageGroup: '٩–١١ سنة',
            sessionNumber: 3,
            sessionTitle: 'مهارة التعبير عن الذات',
            scheduledAt: '2026-11-12T14:00:00Z',
          },
        ],
      }),
    );

    // التحقق من الاسم الأول فقط
    expect(html).toContain('زياد');
    // التحقق من الفئة العمرية
    expect(html).toContain('٩–١١ سنة');
    // التحقق من رقم الجلسة وعنوانها
    expect(html).toContain('الجلسة ');
    expect(html).toContain('3');
    expect(html).toContain('مهارة التعبير عن الذات');
    // التحقق من الإشارة إلى توقيت القاهرة
    expect(html).toContain('بتوقيت القاهرة');
    // التحقق من وجود زر الانضمام المعطل
    expect(html).toContain('الغرفة تُفتح قبل الموعد');
  });
});

describe('SessionReportForm', () => {
  it('يحتوي على حقل sessionId المخفي وخيارات الحضور', () => {
    const html = renderToStaticMarkup(
      createElement(SessionReportForm, { sessionId: 'test-session-123' }),
    );

    expect(html).toContain('type="hidden"');
    expect(html).toContain('name="sessionId"');
    expect(html).toContain('value="test-session-123"');
    expect(html).toContain('حاضر');
    expect(html).toContain('غائب');
  });

  it('يعرض حقول مستوى التفاعل وتحقق الأهداف عند الحضور افتراضيًا', () => {
    const html = renderToStaticMarkup(
      createElement(SessionReportForm, {
        sessionId: 'test-session-123',
        initialValues: { attendance: 'present' },
      }),
    );

    // مستوى التفاعل
    expect(html).toContain('مستوى تفاعل الطفل أثناء الجلسة');
    expect(html).toContain('name="interactionLevel"');
    // تحقق الأهداف
    expect(html).toContain('مدى تحقق أهداف الجلسة التدريبية');
    expect(html).toContain('name="objectivesCompletion"');
    expect(html).toContain('لم تتحقق');
    expect(html).toContain('جزئيًا');
    expect(html).toContain('تحققت');
  });

  it('يخفي حقول مستوى التفاعل وتحقق الأهداف عندما يكون الطفل غائبًا', () => {
    const html = renderToStaticMarkup(
      createElement(SessionReportForm, {
        sessionId: 'test-session-123',
        initialValues: { attendance: 'absent' },
      }),
    );

    // لا تظهر حقول مستوى التفاعل ولا تحقق الأهداف عند الغياب
    expect(html).not.toContain('مستوى تفاعل الطفل أثناء الجلسة');
    expect(html).not.toContain('name="interactionLevel"');
    expect(html).not.toContain('مدى تحقق أهداف الجلسة التدريبية');
    expect(html).not.toContain('name="objectivesCompletion"');
  });

  it('يحتوي على حقول الملخص والتوصية مع الحدود القصوى للأحرف 4000 و 2000', () => {
    const html = renderToStaticMarkup(
      createElement(SessionReportForm, { sessionId: 'test-session-123' }),
    );

    expect(html).toContain('name="summary"');
    expect(html).toContain('maxLength="4000"');
    expect(html).toContain('name="homeRecommendation"');
    expect(html).toContain('maxLength="2000"');
  });

  it('يعرض التنبيه الثابت بخصوص أي مؤشر على أذى أو قلق شديد للطفل', () => {
    const html = renderToStaticMarkup(
      createElement(SessionReportForm, { sessionId: 'test-session-123' }),
    );

    expect(html).toContain(
      'أي مؤشر على أذى أو قلق شديد على الطفل يُبلَّغ فورًا للإدارة ولا يُدوَّن في التقرير فقط',
    );
  });
});
