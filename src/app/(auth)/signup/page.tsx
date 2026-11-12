import type { Metadata } from 'next';
import Link from 'next/link';

import { signUpAction } from '@/actions/auth';
import { AuthForm } from '@/components/forms/AuthForm';
import { SiteFooter, SiteNavbar } from '@/components/site/SiteChrome';
import { getFeatureFlags } from '@/data/site/feature-flags';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = { title: 'إنشاء حساب ولي أمر | رائد' };

export const dynamic = 'force-dynamic';

export default async function SignUpPage() {
  const flags = await getFeatureFlags();
  const open = flags['signup.open'];
  return (
    <div className="flex min-h-screen flex-col bg-raed-cream text-raed-green">
      <SiteNavbar />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-12">
        <h1 className="mb-2 text-3xl font-bold">إنشاء حساب ولي أمر</h1>
        <p className="mb-8 text-raed-green/70">
          الحساب لولي الأمر. تضيف بعده ملف طفلك وتشترك في البرنامج المناسب لعمره.
        </p>
        {open ? (
          <AuthForm mode="signup" action={signUpAction} />
        ) : (
          <p role="status" className="rounded-xl bg-white px-4 py-6 text-raed-green/80">
            {FEATURE_CLOSED_MESSAGES['signup.open']}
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
          .
        </p>
        {flags['growth.source_tracking'] || flags['growth.invite_friend'] ? (
          <p className="mt-3 text-xs leading-6 text-raed-green/70">
            نحفظ مع حسابك القناة التي وصلت منها (مثل إعلان أو دعوة صديق) لنعرف ما يفيد الأسر. لا
            نشاركها مع أي جهة أخرى.
          </p>
        ) : null}
        <p className="mt-6 text-sm leading-7">
          عمرك من 15 إلى 18 سنة وتريد التسجيل بنفسك؟{' '}
          <Link
            href="/signup/member"
            className="inline-block py-1.5 font-bold text-raed-orange-deep hover:underline"
          >
            أنشئ حساب مستخدم
          </Link>
        </p>
        <p className="mt-2 text-sm">
          لديك حساب؟{' '}
          <Link
            href="/login"
            className="inline-block py-1.5 font-bold text-raed-orange-deep hover:underline"
          >
            سجّل الدخول
          </Link>
        </p>
      </main>
      <SiteFooter supportEmail={getSupportEmail()} />
    </div>
  );
}
