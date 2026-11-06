/**
 * سياسة أمان المحتوى على مرحلتين:
 * 1) مُطبَّقة: بنود لا تكسر شيئًا (لا إضافات object، ولا تغيير base، ولا تضمين في إطارات).
 * 2) تقريرية فقط (Report-Only): السياسة الكاملة؛ تُسجّل المخالفات في كونسول المتصفح دون حجب.
 *    'unsafe-inline' للسكربت مؤقت لأن Next يحقن سكربتات مضمّنة للتهيئة، والانتقال إلى nonce خطوة لاحقة
 *    بعد مراقبة التقرير. الصور من Cloudinary العام فقط، والاتصال بـSupabase، وغرفة Daily تُفتح كصفحة مستقلة.
 */
export const cspEnforced = "object-src 'none'; base-uri 'self'; frame-ancestors 'none'";
export const cspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://res.cloudinary.com",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
  "media-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
].join('; ');

/** رؤوس تُرسَل مع كل استجابة. الكاميرا والميكروفون معطّلان في موقعنا: غرفة الفيديو تُفتح في صفحة Daily نفسها لا مضمَّنة. */
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Content-Security-Policy', value: cspEnforced },
  { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // رؤوس أمان + CSP (جزء مُطبَّق وجزء تقريري): docs/roadmap.md 6.4
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  experimental: {
    // رفع إيصال الدفع (حتى 4 ميجا) يمر عبر Server Action
    serverActions: { bodySizeLimit: '5mb' },
  },
  images: {
    // Cloudinary للصور العامة غير الحساسة فقط (docs/adr/0007-storage-split.md)
    remotePatterns: process.env.CLOUDINARY_CLOUD_NAME
      ? [
          {
            protocol: 'https',
            hostname: 'res.cloudinary.com',
            pathname: `/${process.env.CLOUDINARY_CLOUD_NAME}/**`,
          },
        ]
      : [],
  },
};

export default nextConfig;
