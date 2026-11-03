/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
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
