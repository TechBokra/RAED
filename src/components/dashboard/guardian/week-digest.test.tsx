import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { InviteFriendCard } from './InviteFriendCard';
import { WeekDigestCard } from './WeekDigestCard';

describe('WeekDigestCard', () => {
  it('لا يرسم شيئًا بلا بنود', () => {
    expect(renderToStaticMarkup(<WeekDigestCard items={[]} />)).toBe('');
  });

  it('يعرض البند نصًّا أو رابطًا', () => {
    const html = renderToStaticMarkup(
      <WeekDigestCard
        items={[
          { key: 'next', label: 'الجلسة القادمة', text: 'سلمى: السبت', href: '/session/s1' },
          { key: 'home', label: 'شيء تفعله في البيت', text: 'اسأليها عن يومها' },
        ]}
      />,
    );
    expect(html).toContain('نشرة هذا الأسبوع');
    expect(html).toContain('href="/session/s1"');
    expect(html).toContain('اسأليها عن يومها');
    expect(html.match(/<a /g)?.length).toBe(1);
  });
});

describe('InviteFriendCard', () => {
  it('يعرض الكود ورابط الدعوة وواتساب بلا وعد بمكافأة', () => {
    const html = renderToStaticMarkup(
      <InviteFriendCard code="RAED-ABC234" invited={0} origin="https://raed.example" />,
    );
    expect(html).toContain('RAED-ABC234');
    expect(html).toContain('https://raed.example/signup?ref=RAED-ABC234');
    expect(html).toContain('https://wa.me/?text=');
    expect(html).toContain('لم يسجّل أحد بكودك بعد');
    expect(html).not.toMatch(/خصم|مكافأة|هدية|مجان/);
  });

  it('بلا أصل معروف: الكود وحده بلا رابط ولا زر مشاركة', () => {
    const html = renderToStaticMarkup(
      <InviteFriendCard code="RAED-ABC234" invited={1} origin={undefined} />,
    );
    expect(html).toContain('RAED-ABC234');
    expect(html).not.toContain('wa.me');
    expect(html).toContain('سجّلت أسرة واحدة بكودك');
  });
});
