import type { Metadata } from 'next';
import Link from 'next/link';

import { signUpMemberAction } from '@/actions/auth';
import { Footer } from '@/components/Footer';
import { AuthForm } from '@/components/forms/AuthForm';
import { Navbar } from '@/components/Navbar';
import { isFeatureEnabled } from '@/data/feature-flags';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'إنشاء حساب مستخدم | رائد' };

export const dynamic = 'force-dynamic';

export default async function MemberSignUpPage() {
  const open = await isFeatureEnabled('members.signup_open');
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <Navbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">إنشاء حساب مستخدم</h1>
        <p className="mb-4 leading-7 text-raed-green/70">
          لمن عمره من 15 إلى 18 سنة. بعد التسجيل تحصل على كود تعطيه لولي أمرك ليربط حسابك بحسابه؛ هو
          من يشترك ويدفع ويتابع تقدّمك، وأنت تتدرّب وتحلّ تحدياتك.
        </p>
        <p className="mb-8 text-sm text-raed-green/70">
          أقل من 15 سنة؟ يسجّل ولي أمرك من{' '}
          <Link href="/signup" className="font-semibold underline">
            حساب ولي الأمر
          </Link>{' '}
          ويضيفك من حسابه.
        </p>
        {open ? (
          <AuthForm mode="member" action={signUpMemberAction} />
        ) : (
          <p role="status" className="rounded-xl bg-white px-4 py-6 text-raed-green/80">
            {FEATURE_CLOSED_MESSAGES['members.signup_open']}
          </p>
        )}
        <p className="mt-4 text-xs leading-6 text-raed-green/70">
          بإنشاء الحساب فأنت توافق على{' '}
          <Link href="/terms" className="font-semibold underline">
            شروط الاستخدام
          </Link>{' '}
          و
          <Link href="/privacy" className="font-semibold underline">
            سياسة الخصوصية
          </Link>
          ، وتقرّ بأنك اطلعت على{' '}
          <Link href="/child-protection" className="font-semibold underline">
            سياسة حماية الطفل
          </Link>
          ، وبأن الاشتراك يتم عبر ولي أمرك.
        </p>
        <p className="mt-6 text-sm">
          لديك حساب؟{' '}
          <Link
            href="/login"
            className="inline-block py-1.5 font-bold text-raed-orange hover:underline"
          >
            سجّل الدخول
          </Link>
        </p>
      </main>
      <Footer supportEmail={getSupportEmail()} />
    </div>
  );
}
