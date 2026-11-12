import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

import { DEFAULT_TEXTS, type Texts } from '@/lib/site-texts/resolve';

export function QualityAndCoachesSection({ t = DEFAULT_TEXTS }: { t?: Texts }) {
  const contentPillars = [
    {
      title: t('quality.content-pillars.1.title'),
      description: t('quality.content-pillars.1.description'),
      icon: GraduationCap,
    },
    {
      title: t('quality.content-pillars.2.title'),
      description: t('quality.content-pillars.2.description'),
      icon: ShieldCheck,
    },
    {
      title: t('quality.content-pillars.3.title'),
      description: t('quality.content-pillars.3.description'),
      icon: BarChart3,
    },
    {
      title: t('quality.content-pillars.4.title'),
      description: t('quality.content-pillars.4.description'),
      icon: BookOpen,
    },
  ];

  const monitoringItems = [
    {
      title: t('quality.monitoring-items.1.title'),
      description: t('quality.monitoring-items.1.description'),
      tag: t('quality.monitoring-items.1.tag'),
    },
    {
      title: t('quality.monitoring-items.2.title'),
      description: t('quality.monitoring-items.2.description'),
      tag: t('quality.monitoring-items.2.tag'),
    },
    {
      title: t('quality.monitoring-items.3.title'),
      description: t('quality.monitoring-items.3.description'),
      tag: t('quality.monitoring-items.3.tag'),
    },
    {
      title: t('quality.monitoring-items.4.title'),
      description: t('quality.monitoring-items.4.description'),
      tag: t('quality.monitoring-items.4.tag'),
    },
  ];

  const coachCriteria = [
    {
      title: t('quality.coach-criteria.1.title'),
      points: [
        t('quality.coach-criteria.1.points.1'),
        t('quality.coach-criteria.1.points.2'),
        t('quality.coach-criteria.1.points.3'),
      ],
    },
    {
      title: t('quality.coach-criteria.2.title'),
      points: [
        t('quality.coach-criteria.2.points.1'),
        t('quality.coach-criteria.2.points.2'),
        t('quality.coach-criteria.2.points.3'),
      ],
    },
    {
      title: t('quality.coach-criteria.3.title'),
      points: [
        t('quality.coach-criteria.3.points.1'),
        t('quality.coach-criteria.3.points.2'),
        t('quality.coach-criteria.3.points.3'),
      ],
    },
  ];

  return (
    <section id="coaches" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0f3d2e]/10 px-3.5 py-1 text-xs font-bold text-[#0f3d2e]">
            <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
            <span>{t('quality.s1.label1')}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            {t('quality.s1.title1')}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            {t('quality.s1.text1')}
          </p>
        </div>

        {/* 1. Content Development Standards */}
        <div className="mt-14">
          <h3 className="text-lg sm:text-xl font-bold text-[#0f3d2e] mb-6 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#e8892b]" />
            <span>{t('quality.s1.label2')}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {contentPillars.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-[#0f3d2e]/10 bg-white p-5 shadow-xs transition-all hover:shadow-md"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0f3d2e]/10 text-[#0f3d2e] mb-4">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h4 className="text-sm font-bold text-[#0f3d2e] mb-2">{item.title}</h4>
                  <p className="text-xs text-[#0f3d2e]/75 leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Coach Selection & Training (The Core Asset) */}
        <div className="mt-16 rounded-3xl bg-linear-to-br from-[#0f3d2e] to-[#09261c] p-7 sm:p-10 text-white shadow-lg">
          <div className="max-w-3xl mb-8">
            <span className="text-xs font-semibold uppercase text-[#e8892b] tracking-wider">
              {t('quality.s1.label3')}
            </span>
            <h3 className="text-xl sm:text-3xl font-extrabold mt-1">{t('quality.s1.heading1')}</h3>
            <p className="mt-3 text-xs sm:text-sm text-white/80 leading-relaxed">
              {t('quality.s1.text2')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {coachCriteria.map((col, idx) => (
              <div
                key={col.title}
                className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-[#e8892b] mb-1">
                    {t('quality.s1.text3')}
                    {idx + 1}
                  </div>
                  <h4 className="text-base font-bold mb-4">{col.title}</h4>
                  <ul className="space-y-3">
                    {col.points.map((pt) => (
                      <li
                        key={pt}
                        className="flex items-start gap-2.5 text-xs text-white/85 leading-relaxed"
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#e8892b] mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Monitoring & Continuous Evaluation System */}
        <div className="mt-16">
          <h3 className="text-lg sm:text-xl font-bold text-[#0f3d2e] mb-6 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-[#e8892b]" />
            <span>{t('quality.s1.label4')}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {monitoringItems.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#0f3d2e]/10 bg-white p-5 shadow-xs flex flex-col justify-between"
              >
                <div>
                  <span className="inline-block rounded-md bg-[#e8892b]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#e8892b] mb-3">
                    {item.tag}
                  </span>
                  <h4 className="text-sm font-bold text-[#0f3d2e] mb-2">{item.title}</h4>
                  <p className="text-xs text-[#0f3d2e]/75 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
