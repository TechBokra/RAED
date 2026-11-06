import { defineConfig } from '@playwright/test';

/**
 * اختبارات E2E دخانية: تعمل على بناء الإنتاج بلا قاعدة بيانات (الصفحات العامة، التحويل إلى الدخول،
 * رؤوس الأمان، حماية مسارات المهام). الرحلات التي تحتاج قاعدة حقيقية (تسجيل، دفع) تُضاف حين تتوفر
 * بيئة اختبار مستقلة؛ لا نُنشئ بيانات على الإنتاج.
 * التشغيل: `bun run build && bun run e2e`. لتجربة موقع آخر: E2E_BASE_URL=https://... bun run e2e
 */
const PORT = 3200;
const external = process.env['E2E_BASE_URL'];
const chromePath = process.env['CHROME_PATH'];

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: process.env['CI'] ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: external ?? `http://localhost:${PORT}`,
    locale: 'ar-EG',
    launchOptions: chromePath ? { executablePath: chromePath } : {},
  },
  ...(external
    ? {}
    : {
        webServer: {
          command: `bun run start -- -p ${PORT}`,
          url: `http://localhost:${PORT}`,
          reuseExistingServer: !process.env['CI'],
          timeout: 60_000,
        },
      }),
});
