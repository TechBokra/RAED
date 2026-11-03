/** رؤوس تُرسَل مع كل استجابة. الكاميرا والميكروفون معطّلان في موقعنا: غرفة الفيديو تُفتح في صفحة Daily نفسها لا مضمَّنة. */
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // رؤوس أمان أساسية. CSP مؤجَّل (يحتاج nonce وتجربة مع Daily/Cloudinary): docs/roadmap.md 6.4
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
