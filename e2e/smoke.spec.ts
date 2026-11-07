import { expect, test } from '@playwright/test';

const PUBLIC_PAGES = [
  '/',
  '/about',
  '/pillars',
  '/how-it-works',
  '/pricing',
  '/faq',
  '/workshops',
  '/trainers',
  '/child-protection',
  '/privacy',
  '/terms',
  '/login',
  '/signup',
] as const;

test.describe('الصفحات العامة', () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} تُحمَّل بعنوان رئيسي واحد وبلا أخطاء JavaScript`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveCount(1);
      expect(errors).toEqual([]);
    });
  }

  test('الصفحة الرئيسية: دعوة للتسجيل وروابط التذييل الأساسية', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'ابدأ الآن' }).first()).toHaveAttribute(
      'href',
      '/signup',
    );
    const footer = page.locator('footer');
    await expect(footer.getByRole('link', { name: 'مدربو رائد' })).toBeVisible();
  });

  test('اتجاه الصفحة عربي من اليمين لليسار', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', /ar/);
  });
});

test('بيان التطبيق متاح للزائر بهوية رائد وأيقونة صالحة', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);
  const manifest = (await response.json()) as {
    short_name: string;
    dir: string;
    icons: { src: string }[];
  };
  expect(manifest.short_name).toBe('رائد');
  expect(manifest.dir).toBe('rtl');
  const icon = await request.get(manifest.icons[0]?.src ?? '/icon.png');
  expect(icon.status()).toBe(200);
  expect(icon.headers()['content-type']).toContain('image/png');
});

test.describe('الحماية', () => {
  for (const path of [
    '/account',
    '/student',
    '/instructor',
    '/admin',
    '/admin/badges',
    '/admin/kpis',
    '/instructor/profile',
    '/member',
  ]) {
    test(`${path} يحوّل غير المسجّل إلى الدخول`, async ({ page }) => {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login/);
    });
  }

  test('رؤوس الأمان موجودة على كل استجابة', async ({ request }) => {
    const response = await request.get('/');
    const h = response.headers();
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy-report-only']).toContain("default-src 'self'");
    expect(h['x-powered-by']).toBeUndefined();
  });

  for (const job of ['assign-challenges', 'weekly-reports', 'session-reminders']) {
    test(`مهمة cron «${job}» ترفض الطلب بلا سر`, async ({ request }) => {
      const response = await request.get(`/api/cron/${job}`);
      expect(response.status()).toBe(401);
    });
  }

  test('رابط إعلان مجهول لا يحوّل إلى موقع خارجي', async ({ request }) => {
    const response = await request.get('/go/ad/00000000-0000-0000-0000-000000000000', {
      maxRedirects: 0,
    });
    const location = response.headers()['location'];
    if (location) expect(new URL(location, response.url()).host).toBe(new URL(response.url()).host);
    else expect([200, 404]).toContain(response.status());
  });
});
