import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'رائد',
  description: 'منصة عربية للتدريب الشخصي للأطفال والمراهقين.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-white antialiased">{children}</body>
    </html>
  );
}
