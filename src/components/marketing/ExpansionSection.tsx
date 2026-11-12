import { ArrowUpRight, Building2, Globe, Handshake, Sparkles, Tent } from 'lucide-react';

import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

export function ExpansionSection({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  const expansionPillars = [
    {
      title: t('expansion.expansion-pillars.1.title'),
      tag: t('expansion.expansion-pillars.1.tag'),
      icon: Tent,
      description: t('expansion.expansion-pillars.1.description'),
      features: [
        t('expansion.expansion-pillars.1.features.1'),
        t('expansion.expansion-pillars.1.features.2'),
        t('expansion.expansion-pillars.1.features.3'),
      ],
    },
    {
      title: t('expansion.expansion-pillars.2.title'),
      tag: t('expansion.expansion-pillars.2.tag'),
      icon: Globe,
      description: t('expansion.expansion-pillars.2.description'),
      features: [
        t('expansion.expansion-pillars.2.features.1'),
        t('expansion.expansion-pillars.2.features.2'),
        t('expansion.expansion-pillars.2.features.3'),
      ],
    },
    {
      title: t('expansion.expansion-pillars.3.title'),
      tag: t('expansion.expansion-pillars.3.tag'),
      icon: Building2,
      description: t('expansion.expansion-pillars.3.description'),
      features: [
        t('expansion.expansion-pillars.3.features.1'),
        t('expansion.expansion-pillars.3.features.2'),
        t('expansion.expansion-pillars.3.features.3'),
      ],
    },
  ];

  return (
    <section id="expansion" className="py-16 sm:py-24 bg-[#faf8f5] border-t border-[#0f3d2e]/10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e8892b]/15 px-3.5 py-1 text-xs font-bold text-[#e8892b]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('expansion.s1.label1')}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            {t('expansion.s1.title1')}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            {t('expansion.s1.text1')}
          </p>
        </div>

        {/* 3 Expansion Dimensions */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {expansionPillars.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-3xl border border-[#0f3d2e]/10 bg-white p-7 shadow-xs flex flex-col justify-between transition-all hover:shadow-md hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f3d2e]/10 text-[#0f3d2e]">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="rounded-full bg-[#faf8f5] px-3 py-1 text-xs font-bold text-[#0f3d2e] border border-[#0f3d2e]/10">
                      {item.tag}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-[#0f3d2e] mb-3">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/75 leading-relaxed mb-6">
                    {item.description}
                  </p>

                  <div className="space-y-2.5 pt-4 border-t border-[#0f3d2e]/10">
                    {item.features.map((feat) => (
                      <div
                        key={feat}
                        className="flex items-center gap-2 text-xs font-medium text-[#0f3d2e]"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#e8892b]/20 text-[#e8892b] text-[10px] font-bold">
                          ✓
                        </span>
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Institutional Partnership Banner */}
        <div className="mt-12 rounded-3xl bg-linear-to-r from-[#0f3d2e] to-[#185c46] p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-md">
          <div className="space-y-2 text-center md:text-right">
            <h3 className="text-xl font-bold flex items-center justify-center md:justify-start gap-2">
              <Handshake className="h-5 w-5 text-[#e8892b]" />
              <span>{t('expansion.s1.label2')}</span>
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl">{t('expansion.s1.text2')}</p>
          </div>

          <a
            href="#footer"
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-[#e8892b] px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#d3751a] transition-all"
          >
            <span>{t('expansion.s1.label3')}</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
