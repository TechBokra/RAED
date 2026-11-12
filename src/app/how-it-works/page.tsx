import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
  Video,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { AdSlot } from '@/components/ads/AdSlot';
import { DualInteractionSection } from '@/components/marketing/DualInteractionSection';
import { MarketingShell } from '@/components/site/MarketingShell';
import { SlotImage } from '@/components/site/SlotImage';
import { getSiteTexts } from '@/data/site/site-texts';
import { textsFor } from '@/lib/site-texts/resolve';

export const metadata: Metadata = {
  title: 'كيف تعمل الجلسات | رائد',
  description:
    'شرح رحلة الطفل في رائد: جلسة فردية أسبوعية 40 دقيقة مع مدرب معتمد، تحدٍّ يومي قصير داخل المنصة بالتلعيب، وتقارير أسبوعية لولي الأمر.',
};

export const revalidate = 300;

export default async function HowItWorksPage() {
  const t = await getSiteTexts();
  const journeySteps = [
    {
      num: '٠١',
      title: t('how.journey-steps.1.title'),
      subtitle: t('how.journey-steps.1.subtitle'),
      description: t('how.journey-steps.1.description'),
      tag: t('how.journey-steps.1.tag'),
    },
    {
      num: '٠٢',
      title: t('how.journey-steps.2.title'),
      subtitle: t('how.journey-steps.2.subtitle'),
      description: t('how.journey-steps.2.description'),
      tag: t('how.journey-steps.2.tag'),
    },
    {
      num: '٠٣',
      title: t('how.journey-steps.3.title'),
      subtitle: t('how.journey-steps.3.subtitle'),
      description: t('how.journey-steps.3.description'),
      tag: t('how.journey-steps.3.tag'),
    },
    {
      num: '٠٤',
      title: t('how.journey-steps.4.title'),
      subtitle: t('how.journey-steps.4.subtitle'),
      description: t('how.journey-steps.4.description'),
      tag: t('how.journey-steps.4.tag'),
    },
  ];

  return (
    <MarketingShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-raed-green/10 bg-white/60">
        <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange-deep mb-4">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('how.s1.label1')}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-raed-green">
            {t('how.s1.h11')} <span className="text-raed-orange-deep">{t('how.s1.label2')}</span>؟
          </h1>

          <p className="mt-5 text-base sm:text-lg leading-relaxed text-raed-green/85 max-w-2xl mx-auto">
            {t('how.s1.text1')} <strong className="text-raed-green">{t('how.s1.em1')}</strong>{' '}
            {t('how.s1.text2')}
            <strong className="text-raed-green">{t('how.s1.em2')}</strong> {t('how.s1.text3')}
            <strong className="text-raed-green">{t('how.s1.em3')}</strong> {t('how.s1.text4')}
          </p>

          <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs sm:text-sm font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
              <Clock className="h-4 w-4 text-raed-orange" />
              <span>{t('how.s1.label3')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
              <Video className="h-4 w-4 text-raed-green" />
              <span>{t('how.s1.label4')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
              <Sparkles className="h-4 w-4 text-raed-orange" />
              <span>{t('how.s1.label5')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
              <FileText className="h-4 w-4 text-raed-green" />
              <span>{t('how.s1.label6')}</span>
            </span>
          </div>

          <SlotImage
            slot="heroHowItWorks"
            fallback={<Video aria-hidden="true" />}
            className="mx-auto mt-10 w-full max-w-3xl"
          />
        </div>
      </section>

      {/* 3 Core Pillars of the Week */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
              {t('how.s2.title1')}
            </h2>
            <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">{t('how.s2.text1')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {/* Pillar 1: Session */}
            <div className="rounded-3xl border border-raed-green/15 bg-white p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-green text-white">
                    <Video className="h-6 w-6 text-raed-orange" />
                  </div>
                  <span className="rounded-full bg-raed-green/10 px-3 py-1 text-xs font-bold text-raed-green">
                    {t('how.s2.label1')}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-raed-green mb-3">{t('how.s2.heading1')}</h3>
                <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                  {t('how.s2.text2')}
                </p>

                <ul className="space-y-2.5 text-xs text-raed-green/85">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label2')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label3')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label4')}</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Pillar 2: Daily Challenge */}
            <div className="rounded-3xl border border-raed-orange/30 bg-white p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-orange text-raed-green">
                    <Trophy className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-raed-orange/15 px-3 py-1 text-xs font-bold text-raed-orange-deep">
                    {t('how.s2.label5')}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-raed-green mb-3">{t('how.s2.heading2')}</h3>
                <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                  {t('how.s2.text3')}
                </p>

                <ul className="space-y-2.5 text-xs text-raed-green/85">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                    <span>{t('how.s2.label6')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                    <span>{t('how.s2.label7')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                    <span>{t('how.s2.label8')}</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Pillar 3: Weekly Report */}
            <div className="rounded-3xl border border-raed-green/15 bg-white p-7 shadow-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-green text-white">
                    <FileText className="h-6 w-6 text-raed-orange" />
                  </div>
                  <span className="rounded-full bg-raed-green/10 px-3 py-1 text-xs font-bold text-raed-green">
                    {t('how.s2.label9')}
                  </span>
                </div>

                <h3 className="text-xl font-bold text-raed-green mb-3">{t('how.s2.heading3')}</h3>
                <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                  {t('how.s2.text4')}
                </p>

                <ul className="space-y-2.5 text-xs text-raed-green/85">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label10')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label11')}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                    <span>{t('how.s2.label12')}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      <AdSlot page="how-it-works" />

      {/* 4 Steps Roadmap */}
      <section className="py-16 sm:py-24 bg-white/70 border-y border-raed-green/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
              {t('how.s3.title1')}
            </h2>
            <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">{t('how.s3.text1')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {journeySteps.map((step) => (
              <div
                key={step.num}
                className="rounded-3xl border border-raed-green/10 bg-white p-6 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-2xl font-black text-raed-orange-deep">{step.num}</span>
                    <span className="rounded-full bg-raed-cream px-2.5 py-0.5 text-[11px] font-bold text-raed-green border border-raed-green/10">
                      {step.subtitle}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-raed-green mb-2">{step.title}</h3>
                  <p className="text-xs text-raed-green/75 leading-relaxed">{step.description}</p>
                </div>

                <div className="mt-6 pt-3 border-t border-raed-green/10">
                  <span className="text-[11px] font-semibold text-raed-orange-deep">
                    {step.tag}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Child Safety & Privacy Guarantees */}
      <section className="py-16 sm:py-24">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl bg-linear-to-br from-raed-green to-raed-green-dark p-8 sm:p-12 text-white shadow-lg">
            <div className="flex items-center gap-3 mb-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-raed-orange">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-semibold uppercase text-raed-orange-deep tracking-wider">
                  {t('how.s4.label1')}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold">{t('how.s4.heading1')}</h3>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-3xl mb-8">
              {t('how.s4.text1')}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                <Lock className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">{t('how.s4.heading2')}</h4>
                  <p className="text-xs text-white/80 leading-relaxed">{t('how.s4.text2')}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">{t('how.s4.heading3')}</h4>
                  <p className="text-xs text-white/80 leading-relaxed">{t('how.s4.text3')}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                <Compass className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">{t('how.s4.heading4')}</h4>
                  <p className="text-xs text-white/80 leading-relaxed">{t('how.s4.text4')}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-white mb-1">{t('how.s4.heading5')}</h4>
                  <p className="text-xs text-white/80 leading-relaxed">{t('how.s4.text5')}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DualInteractionSection texts={textsFor(t, 'dual.')} />

      {/* CTA Next Steps */}
      <section className="pb-16 sm:pb-24">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="rounded-3xl border border-raed-green/15 bg-white p-8 sm:p-12 shadow-xs">
            <h3 className="text-xl sm:text-2xl font-bold text-raed-green">
              {t('how.s5.heading1')}
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-raed-green/75 max-w-xl mx-auto leading-relaxed">
              {t('how.s5.text1')}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/faq"
                className="inline-flex items-center gap-2 rounded-xl bg-raed-green px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-raed-green-light transition-all"
              >
                <HelpCircle className="h-4 w-4 text-raed-orange" />
                <span>{t('how.s5.label1')}</span>
              </Link>

              <Link
                href="/pillars"
                className="inline-flex items-center gap-2 rounded-xl border border-raed-green/20 bg-raed-cream px-5 py-3 text-xs sm:text-sm font-bold text-raed-green hover:bg-raed-green/5 transition-all"
              >
                <ArrowLeft className="h-4 w-4 text-raed-orange" />
                <span>{t('how.s5.label2')}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
