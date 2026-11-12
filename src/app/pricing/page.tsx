import {
  ArrowLeft,
  Compass,
  CreditCard,
  Receipt,
  ShieldCheck,
  Sprout,
  Trophy,
  Video,
  Wallet,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { AdSlot } from '@/components/ads/AdSlot';
import { PageHero } from '@/components/marketing/PageHero';
import { PlanExplorer } from '@/components/marketing/PlanExplorer';
import { MarketingShell } from '@/components/site/MarketingShell';
import { SlotImage } from '@/components/site/SlotImage';
import { LoadError } from '@/components/ui/PageStates';
import { getPlanOutlines, getPublicPlans } from '@/data/commerce/public-plans';
import { getSiteTexts } from '@/data/site/site-texts';

export const metadata: Metadata = {
  title: 'الباقات والأسعار | رائد',
  description:
    'باقات الاشتراك في رائد: جلسات أسبوعية مع مدرب معتمد، السعر الإجمالي وسعر الجلسة، وخطوات الدفع بالتحويل.',
};

// الأسعار من القاعدة، تُخزَّن الصفحة وتُجدَّد كل خمس دقائق وفورًا عند تعديل خطة (وسم plans).

const INCLUDED = [
  { icon: Video, text: 'جلسة فيديو فردية ٤٠ دقيقة أسبوعيًا مع مدرب معتمد مخصص لطفلك' },
  { icon: ShieldCheck, text: 'تحدٍّ يومي قصير داخل المنصة بنقاط وشارات، دون ضغط على الطفل' },
  { icon: Receipt, text: 'تقارير ومتابعة لولي الأمر بعد الجلسات' },
] as const;

const PAYMENT_STEPS = [
  'اختر الباقة المناسبة لطفلك من حسابك.',
  'حوّل المبلغ عبر إنستاباي أو فودافون كاش، وارفع صورة الإيصال.',
  'يؤكد فريق رائد الدفع، ثم تُجدول الجلسات وتبدأ الرحلة.',
] as const;

export const revalidate = 300;

export default async function PricingPage() {
  const t = await getSiteTexts();
  const [plans, outlines] = await Promise.all([getPublicPlans(), getPlanOutlines()]);

  return (
    <MarketingShell>
      <PageHero
        slot="heroPricing"
        icon={<Wallet aria-hidden="true" />}
        eyebrow={t('pricing.hero.eyebrow')}
        title={t('pricing.hero.title')}
        lead={t('pricing.hero.lead')}
      />

      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {plans === null ? (
            <LoadError what="الباقات" />
          ) : plans.length === 0 ? (
            <div className="rounded-3xl border border-raed-green/15 bg-white p-8 text-center sm:p-12">
              <h2 className="text-xl font-extrabold sm:text-2xl">باب الاشتراك يفتح قريبًا</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-raed-green/75">
                نراجع المحتوى مع فريقنا العلمي قبل فتح التسجيل. يمكنك الآن إنشاء حساب وإضافة ملف
                طفلك، وستجد الباقات متاحة في حسابك فور فتح الاشتراك.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/signup"
                  className="rounded-xl bg-raed-orange px-6 py-3 text-sm font-bold text-raed-green transition hover:bg-raed-orange/90"
                >
                  إنشاء حساب ولي أمر
                </Link>
                <Link
                  href="/how-it-works"
                  className="rounded-xl border border-raed-green/30 px-6 py-3 text-sm font-semibold transition hover:bg-raed-sand/50"
                >
                  كيف تعمل الجلسات
                </Link>
              </div>
            </div>
          ) : (
            <PlanExplorer
              plans={plans}
              outlines={outlines}
              images={[
                <SlotImage
                  key="short"
                  slot="planShort"
                  bare
                  tone="green"
                  sizes="(min-width: 1024px) 33vw, 100vw"
                  fallback={<Sprout aria-hidden="true" />}
                />,
                <SlotImage
                  key="mid"
                  slot="planMid"
                  bare
                  tone="night"
                  sizes="(min-width: 1024px) 33vw, 100vw"
                  fallback={<Compass aria-hidden="true" />}
                />,
                <SlotImage
                  key="long"
                  slot="planLong"
                  bare
                  tone="orange"
                  sizes="(min-width: 1024px) 33vw, 100vw"
                  fallback={<Trophy aria-hidden="true" />}
                />,
              ]}
            />
          )}
        </div>
      </section>

      <AdSlot page="pricing" />

      <section className="border-y border-raed-green/10 bg-white/60 py-14 sm:py-16">
        <div className="mx-auto grid max-w-5xl gap-10 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-xl font-extrabold">ماذا يشمل الاشتراك؟</h2>
            <ul className="mt-5 space-y-4">
              {INCLUDED.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-3 text-sm leading-relaxed">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-raed-orange-deep" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <CreditCard className="h-5 w-5 text-raed-orange-deep" />
              كيف يتم الدفع؟
            </h2>
            <ol className="mt-5 list-decimal space-y-3 ps-5 text-sm leading-relaxed marker:font-bold marker:text-raed-orange">
              {PAYMENT_STEPS.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="py-14 text-center sm:py-16">
        <p className="text-sm text-raed-green/75">لديك سؤال عن الأسعار أو المواعيد؟</p>
        <Link
          href="/faq"
          className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-raed-orange-deep hover:underline"
        >
          <span>راجع الأسئلة الشائعة</span>
          <ArrowLeft className="h-4 w-4" />
        </Link>
      </section>
    </MarketingShell>
  );
}
