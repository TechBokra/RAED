import './globals.css';

import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'رائد | منهجية رائد للتدريب والتنمية — بناء جيل واعٍ، قوي، ومُلهم',
  description:
    'منظومة تربوية متكاملة للتنمية الشاملة والمتوازنة للأطفال والمراهقين في العالم العربي.',
};

export const viewport: Viewport = { themeColor: '#0f3d2e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-raed-cream text-raed-green antialiased selection:bg-raed-orange selection:text-white">
        {children}
      </body>
    </html>
  );
}
