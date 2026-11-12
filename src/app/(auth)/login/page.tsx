import type { Metadata } from 'next';
import Link from 'next/link';

import { signInAction } from '@/actions/auth';
import { AuthForm } from '@/components/forms/AuthForm';
import { SiteFooter, SiteNavbar } from '@/components/site/SiteChrome';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'تسجيل الدخول | رائد' };

const REASONS: Record<string, string> = {
  suspended: 'هذا الحساب موقوف. تواصل مع الدعم.',
  confirm_failed: 'رابط التأكيد غير صالح أو منتهٍ. سجّل الدخول أو أنشئ الحساب من جديد.',
};

type Props = { searchParams: Promise<{ next?: string; reason?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next, reason } = await searchParams;
  const notice = reason ? REASONS[reason] : undefined;

  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <SiteNavbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">تسجيل الدخول</h1>
        <p className="mb-8 text-raed-green/70">أهلًا بعودتك إلى رائد.</p>
        {notice ? (
          <p role="alert" className="mb-6 rounded-xl bg-raed-orange-light px-4 py-3 text-sm">
            {notice}
          </p>
        ) : null}
        <AuthForm mode="login" action={signInAction} {...(next ? { next } : {})} />
        <p className="mt-6 text-sm">
          <Link
            href="/forgot-password"
            className="inline-block py-1.5 font-bold text-raed-orange-deep hover:underline"
          >
            نسيت كلمة المرور؟
          </Link>
        </p>
        <p className="mt-3 text-sm">
          ليس لديك حساب؟{' '}
          <Link
            href="/signup"
            className="inline-block py-1.5 font-bold text-raed-orange-deep hover:underline"
          >
            أنشئ حساب ولي أمر
          </Link>
        </p>
        <p className="mt-1 text-sm leading-7">
          عمرك من 15 إلى 18 سنة وتريد التسجيل بنفسك؟{' '}
          <Link
            href="/signup/member"
            className="inline-block py-1.5 font-bold text-raed-orange-deep hover:underline"
          >
            أنشئ حساب مستخدم
          </Link>
        </p>
      </main>
      <SiteFooter supportEmail={getSupportEmail()} />
    </div>
  );
}
