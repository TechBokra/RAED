import {
  Eye,
  Gamepad2,
  HeartHandshake,
  Layers,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';

import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

export function FoundationsSection({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  const coreValues = [
    {
      title: t('foundations.core-values.1.title'),
      description: t('foundations.core-values.1.description'),
      icon: Layers,
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      title: t('foundations.core-values.2.title'),
      description: t('foundations.core-values.2.description'),
      icon: SlidersHorizontal,
      color: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      title: t('foundations.core-values.3.title'),
      description: t('foundations.core-values.3.description'),
      icon: Gamepad2,
      color: 'bg-orange-50 text-orange-800 border-orange-200',
    },
    {
      title: t('foundations.core-values.4.title'),
      description: t('foundations.core-values.4.description'),
      icon: ShieldCheck,
      color: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      title: t('foundations.core-values.5.title'),
      description: t('foundations.core-values.5.description'),
      icon: HeartHandshake,
      color: 'bg-blue-50 text-blue-800 border-blue-200',
    },
  ];

  return (
    <section id="foundations" className="py-16 sm:py-24 bg-white/60 border-y border-[#0f3d2e]/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0f3d2e]/10 px-3.5 py-1 text-xs font-bold text-[#0f3d2e]">
            <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
            <span>{t('foundations.s1.label1')}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            {t('foundations.s1.title1')}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            {t('foundations.s1.text1')}
          </p>
        </div>

        {/* Vision & Mission Two-Column Cards */}
        <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Vision */}
          <div className="relative overflow-hidden rounded-3xl border border-[#0f3d2e]/15 bg-linear-to-br from-[#0f3d2e] to-[#195e47] p-8 text-white shadow-md">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs text-[#e8892b]">
                <Eye className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-semibold tracking-wider text-[#e8892b] uppercase">
                  {t('foundations.s1.label2')}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold">{t('foundations.s1.heading1')}</h3>
              </div>
            </div>
            <p className="mt-5 text-sm sm:text-base leading-relaxed text-white/90">
              {t('foundations.s1.text2')}
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">
                {t('foundations.s1.label3')}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">
                {t('foundations.s1.label4')}
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">
                {t('foundations.s1.label5')}
              </span>
            </div>
          </div>

          {/* Mission */}
          <div className="relative overflow-hidden rounded-3xl border border-[#e8892b]/25 bg-linear-to-br from-[#faf8f5] to-[#f4ede2] p-8 text-[#0f3d2e] shadow-md">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8892b]/20 text-[#e8892b]">
                <Send className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-semibold tracking-wider text-[#e8892b] uppercase">
                  {t('foundations.s1.label6')}
                </span>
                <h3 className="text-xl sm:text-2xl font-bold">{t('foundations.s1.heading2')}</h3>
              </div>
            </div>
            <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#0f3d2e]/90">
              {t('foundations.s1.text3')}
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                {t('foundations.s1.label7')}
              </span>
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                {t('foundations.s1.label8')}
              </span>
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                {t('foundations.s1.label9')}
              </span>
            </div>
          </div>
        </div>

        {/* Core Values */}
        <div className="mt-14">
          <div className="text-center mb-8">
            <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
              {t('foundations.s1.heading3')}
            </h3>
            <p className="text-xs sm:text-sm text-[#0f3d2e]/70 mt-1">{t('foundations.s1.text4')}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {coreValues.map((val, idx) => {
              const Icon = val.icon;
              return (
                <div
                  key={val.title}
                  className="rounded-2xl border border-[#0f3d2e]/10 bg-white p-5 shadow-xs transition-all hover:shadow-md hover:-translate-y-1 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f3d2e]/10 text-[#0f3d2e]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-bold text-[#e8892b]">٠{idx + 1}</span>
                    </div>
                    <h4 className="text-base font-bold text-[#0f3d2e] mb-2">{val.title}</h4>
                    <p className="text-xs text-[#0f3d2e]/75 leading-relaxed">{val.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
