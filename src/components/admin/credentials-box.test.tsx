import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { CredentialsBox, credentialsWhatsAppLink } from './CredentialsBox';

const base = { identifier: 'nuha@example.com', password: 'Abc123xyz789' };

describe('CredentialsBox', () => {
  it('بوجود الهاتف: رابط واتساب إلى الرقم الدولي برسالة فيها المعرّف والسر والرابط', () => {
    const url = credentialsWhatsAppLink({
      ...base,
      recipient: { name: 'نهى', phone: '201012345678' },
      loginUrl: 'https://raed.test/login',
    });
    expect(url.startsWith('https://wa.me/201012345678?text=')).toBe(true);
    const text = decodeURIComponent(url.split('text=')[1] ?? '');
    expect(text).toContain('نهى');
    expect(text).toContain(base.identifier);
    expect(text).toContain(base.password);
    expect(text).toContain('https://raed.test/login');
  });

  it('بلا هاتف: يفتح واتساب لاختيار جهة الاتصال بدل رقم مخترع', () => {
    const html = renderToStaticMarkup(<CredentialsBox credentials={base} />);
    expect(html).toContain('https://wa.me/?text=');
    expect(html).toContain('اختيار جهة الاتصال');
    expect(html).toContain('لن تظهر مرة أخرى');
  });

  it('الزر يفتح في تبويب جديد دون تسريب المُحيل', () => {
    const html = renderToStaticMarkup(
      <CredentialsBox credentials={{ ...base, recipient: { phone: '01012345678' } }} />,
    );
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
