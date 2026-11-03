import type { Metadata } from 'next';
import Link from 'next/link';

import { signUpAction } from '@/actions/auth';
import { Footer } from '@/components/Footer';
import { AuthForm } from '@/components/forms/AuthForm';
import { Navbar } from '@/components/Navbar';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'إنشاء حساب ولي أمر | رائد' };

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">إنشاء حساب ولي أمر</h1>
        <p className="mb-8 text-raed-green/70">
          الحساب لولي الأمر. تضيف بعده ملف طفلك وتشترك في البرنامج المناسب لعمره.
        </p>
        <AuthForm mode="signup" action={signUpAction} />
        <p className="mt-6 text-sm">
          لديك حساب؟{' '}
          <Link href="/login" className="font-bold text-raed-orange hover:underline">
            سجّل الدخول
          </Link>
        </p>
      </main>
      <Footer supportEmail={getSupportEmail()} />
    </div>
  );
}
