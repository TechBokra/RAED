import type { ReactNode } from 'react';

import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { getSupportEmail } from '@/lib/support';

/** إطار الصفحات العامة: شريط التنقل + المحتوى + التذييل (مصدر واحد بدل تكراره في كل صفحة). */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer supportEmail={getSupportEmail()} />
    </div>
  );
}
