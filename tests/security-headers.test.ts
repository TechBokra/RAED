import { describe, expect, it } from 'vitest';

import nextConfig, { cspReportOnly, securityHeaders } from '../next.config.mjs';

describe('رؤوس الأمان', () => {
  const byKey = Object.fromEntries(securityHeaders.map((h) => [h.key, h.value]));

  it('تمنع التخمين النوعي والتضمين في إطارات والتسريب عبر المُحيل', () => {
    expect(byKey['X-Content-Type-Options']).toBe('nosniff');
    expect(byKey['X-Frame-Options']).toBe('DENY');
    expect(byKey['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('تعطّل الكاميرا والميكروفون والموقع على موقعنا (الغرفة صفحة Daily مستقلة)', () => {
    expect(byKey['Permissions-Policy']).toMatch(/camera=\(\)/);
    expect(byKey['Permissions-Policy']).toMatch(/microphone=\(\)/);
    expect(byKey['Permissions-Policy']).toMatch(/geolocation=\(\)/);
  });

  it('CSP: المُطبَّق آمن، والتقريري يحصر المصادر دون حجب', () => {
    expect(byKey['Content-Security-Policy']).toContain("object-src 'none'");
    expect(byKey['Content-Security-Policy']).toContain("frame-ancestors 'none'");
    // المُطبَّق لا يقيّد السكربت ولا الاتصال (لئلا يكسر الموقع)
    expect(byKey['Content-Security-Policy']).not.toMatch(/script-src|default-src|connect-src/);
    expect(byKey['Content-Security-Policy-Report-Only']).toBe(cspReportOnly);
    expect(cspReportOnly).toContain("default-src 'self'");
    expect(cspReportOnly).toContain('https://res.cloudinary.com');
    expect(cspReportOnly).toContain("frame-src 'none'");
  });

  it('تُطبَّق على كل المسارات ولا نكشف نوع الخادم', async () => {
    const rules = await nextConfig.headers?.();
    expect(rules?.[0]?.source).toBe('/:path*');
    expect(rules?.[0]?.headers).toEqual(securityHeaders);
    expect(nextConfig.poweredByHeader).toBe(false);
  });
});
