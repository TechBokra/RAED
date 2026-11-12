import { describe, expect, it } from 'vitest';

import { buildWhatsAppLink, credentialsMessage } from '@/lib/integrations/whatsapp';

describe('buildWhatsAppLink', () => {
  it('يبني رابط wa.me برقم دولي ونص مرمّز', () => {
    const url = buildWhatsAppLink('01012345678', 'مرحبا\nسطر 2');
    expect(url.startsWith('https://wa.me/201012345678?text=')).toBe(true);
    expect(decodeURIComponent(url.split('text=')[1] ?? '')).toBe('مرحبا\nسطر 2');
  });

  it('بلا رقم صالح يفتح واتساب لاختيار جهة الاتصال', () => {
    expect(buildWhatsAppLink(null, 'x')).toBe('https://wa.me/?text=x');
    expect(buildWhatsAppLink('abc', 'x')).toBe('https://wa.me/?text=x');
  });
});

describe('credentialsMessage', () => {
  it('يتضمن المعرّف والسر والتحذير، ويحذف الأسطر الاختيارية الغائبة', () => {
    const msg = credentialsMessage({ identifier: 'a@b.com', password: 'Pw123' });
    expect(msg).toContain('المعرّف: a@b.com');
    expect(msg).toContain('كلمة السر المؤقتة: Pw123');
    expect(msg).toContain('تغيير كلمة السر');
    expect(msg).not.toContain('رابط الدخول');
    expect(msg.startsWith('السلام عليكم،')).toBe(true);
  });

  it('يضيف الاسم والرابط والملاحظة عند وجودها', () => {
    const msg = credentialsMessage({
      name: 'أحمد',
      identifier: 'raed-abc',
      password: 'Pw',
      loginUrl: 'https://x.test/login',
      note: 'حساب الطالب سارة',
    });
    expect(msg).toContain('السلام عليكم أحمد،');
    expect(msg).toContain('رابط الدخول: https://x.test/login');
    expect(msg).toContain('حساب الطالب سارة');
  });
});
