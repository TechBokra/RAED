import type { Metadata } from 'next';
import Link from 'next/link';

import { requestPasswordResetAction } from '@/actions/auth';
import { Footer } from '@/components/Footer';
import { PasswordForm } from '@/components/forms/PasswordForm';
import { Navbar } from '@/components/Navbar';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'نسيت كلمة المرور | رائد' };

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">نسيت كلمة المرور؟</h1>
        <p className="mb-8 text-raed-green/70">
          اكتب بريدك وسنرسل لك رابطًا لتعيين كلمة مرور جديدة. أما حساب الطفل فيعيد ولي الأمر تعيينه
          من لوحته.
        </p>
        <PasswordForm mode="request" action={requestPasswordResetAction} />
        <p className="mt-6 text-sm">
          <Link href="/login" className="font-bold text-raed-orange hover:underline">
            رجوع لتسجيل الدخول
          </Link>
        </p>
      </main>
      <Footer supportEmail={getSupportEmail()} />
    </div>
  );
}
