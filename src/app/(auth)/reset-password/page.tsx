import type { Metadata } from 'next';

import { updatePasswordAction } from '@/actions/auth';
import { Footer } from '@/components/Footer';
import { PasswordForm } from '@/components/forms/PasswordForm';
import { Navbar } from '@/components/Navbar';
import { requireUser } from '@/lib/auth/session';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'كلمة مرور جديدة | رائد' };

export default async function ResetPasswordPage() {
  // الوصول عبر رابط الاسترداد ينشئ جلسة؛ بدونها نرسله لتسجيل الدخول.
  await requireUser('/reset-password');
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-8 text-3xl font-bold">كلمة مرور جديدة</h1>
        <PasswordForm mode="update" action={updatePasswordAction} />
      </main>
      <Footer supportEmail={getSupportEmail()} />
    </div>
  );
}
