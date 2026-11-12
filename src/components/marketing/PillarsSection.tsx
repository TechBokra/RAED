'use client';

import {
  Activity,
  Brain,
  Check,
  Compass,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import { useState } from 'react';

import { bag, type TextBag } from '@/lib/site-texts/bag';

interface PillarData {
  id: string;
  name: string;
  subtitle: string;
  icon: typeof Brain;
  color: string;
  borderColor: string;
  badgeBg: string;
  badgeColor: string;
  accentHex: string;
  description: string;
  competencies: string[];
  sessionFocus: string;
  dailyChallengeExample: {
    title: string;
    description: string;
    points: number;
    badge: string;
  };
  impactQuote: string;
}

export function PillarsSection({ texts }: { texts: TextBag }) {
  const t = bag(texts);
  const pillars: PillarData[] = [
    {
      id: 'psychological',
      name: t('pillars-detail.pillars.1.name'),
      subtitle: t('pillars-detail.pillars.1.subtitle'),
      icon: Brain,
      color: 'bg-emerald-50 text-[#0f3d2e]',
      borderColor: 'border-emerald-200',
      badgeBg: 'bg-emerald-100',
      badgeColor: 'text-emerald-900',
      accentHex: '#0f3d2e',
      description: t('pillars-detail.pillars.1.description'),
      competencies: [
        t('pillars-detail.pillars.1.competencies.1'),
        t('pillars-detail.pillars.1.competencies.2'),
        t('pillars-detail.pillars.1.competencies.3'),
        t('pillars-detail.pillars.1.competencies.4'),
        t('pillars-detail.pillars.1.competencies.5'),
      ],
      sessionFocus: t('pillars-detail.pillars.1.session-focus'),
      dailyChallengeExample: {
        title: t('pillars-detail.pillars.1.daily-challenge-example.title'),
        description: t('pillars-detail.pillars.1.daily-challenge-example.description'),
        points: 15,
        badge: t('pillars-detail.pillars.1.daily-challenge-example.badge'),
      },
      impactQuote: t('pillars-detail.pillars.1.impact-quote'),
    },
    {
      id: 'social',
      name: t('pillars-detail.pillars.2.name'),
      subtitle: t('pillars-detail.pillars.2.subtitle'),
      icon: Users,
      color: 'bg-amber-50 text-amber-900',
      borderColor: 'border-amber-200',
      badgeBg: 'bg-amber-100',
      badgeColor: 'text-amber-900',
      accentHex: '#e8892b',
      description: t('pillars-detail.pillars.2.description'),
      competencies: [
        t('pillars-detail.pillars.2.competencies.1'),
        t('pillars-detail.pillars.2.competencies.2'),
        t('pillars-detail.pillars.2.competencies.3'),
        t('pillars-detail.pillars.2.competencies.4'),
        t('pillars-detail.pillars.2.competencies.5'),
      ],
      sessionFocus: t('pillars-detail.pillars.2.session-focus'),
      dailyChallengeExample: {
        title: t('pillars-detail.pillars.2.daily-challenge-example.title'),
        description: t('pillars-detail.pillars.2.daily-challenge-example.description'),
        points: 20,
        badge: t('pillars-detail.pillars.2.daily-challenge-example.badge'),
      },
      impactQuote: t('pillars-detail.pillars.2.impact-quote'),
    },
    {
      id: 'values',
      name: t('pillars-detail.pillars.3.name'),
      subtitle: t('pillars-detail.pillars.3.subtitle'),
      icon: ShieldCheck,
      color: 'bg-teal-50 text-teal-900',
      borderColor: 'border-teal-200',
      badgeBg: 'bg-teal-100',
      badgeColor: 'text-teal-900',
      accentHex: '#185c46',
      description: t('pillars-detail.pillars.3.description'),
      competencies: [
        t('pillars-detail.pillars.3.competencies.1'),
        t('pillars-detail.pillars.3.competencies.2'),
        t('pillars-detail.pillars.3.competencies.3'),
        t('pillars-detail.pillars.3.competencies.4'),
        t('pillars-detail.pillars.3.competencies.5'),
      ],
      sessionFocus: t('pillars-detail.pillars.3.session-focus'),
      dailyChallengeExample: {
        title: t('pillars-detail.pillars.3.daily-challenge-example.title'),
        description: t('pillars-detail.pillars.3.daily-challenge-example.description'),
        points: 15,
        badge: t('pillars-detail.pillars.3.daily-challenge-example.badge'),
      },
      impactQuote: t('pillars-detail.pillars.3.impact-quote'),
    },
    {
      id: 'health',
      name: t('pillars-detail.pillars.4.name'),
      subtitle: t('pillars-detail.pillars.4.subtitle'),
      icon: Activity,
      color: 'bg-rose-50 text-rose-900',
      borderColor: 'border-rose-200',
      badgeBg: 'bg-rose-100',
      badgeColor: 'text-rose-900',
      accentHex: '#be123c',
      description: t('pillars-detail.pillars.4.description'),
      competencies: [
        t('pillars-detail.pillars.4.competencies.1'),
        t('pillars-detail.pillars.4.competencies.2'),
        t('pillars-detail.pillars.4.competencies.3'),
        t('pillars-detail.pillars.4.competencies.4'),
        t('pillars-detail.pillars.4.competencies.5'),
      ],
      sessionFocus: t('pillars-detail.pillars.4.session-focus'),
      dailyChallengeExample: {
        title: t('pillars-detail.pillars.4.daily-challenge-example.title'),
        description: t('pillars-detail.pillars.4.daily-challenge-example.description'),
        points: 15,
        badge: t('pillars-detail.pillars.4.daily-challenge-example.badge'),
      },
      impactQuote: t('pillars-detail.pillars.4.impact-quote'),
    },
    {
      id: 'personal',
      name: t('pillars-detail.pillars.5.name'),
      subtitle: t('pillars-detail.pillars.5.subtitle'),
      icon: UserCheck,
      color: 'bg-indigo-50 text-indigo-900',
      borderColor: 'border-indigo-200',
      badgeBg: 'bg-indigo-100',
      badgeColor: 'text-indigo-900',
      accentHex: '#4338ca',
      description: t('pillars-detail.pillars.5.description'),
      competencies: [
        t('pillars-detail.pillars.5.competencies.1'),
        t('pillars-detail.pillars.5.competencies.2'),
        t('pillars-detail.pillars.5.competencies.3'),
        t('pillars-detail.pillars.5.competencies.4'),
        t('pillars-detail.pillars.5.competencies.5'),
      ],
      sessionFocus: t('pillars-detail.pillars.5.session-focus'),
      dailyChallengeExample: {
        title: t('pillars-detail.pillars.5.daily-challenge-example.title'),
        description: t('pillars-detail.pillars.5.daily-challenge-example.description'),
        points: 20,
        badge: t('pillars-detail.pillars.5.daily-challenge-example.badge'),
      },
      impactQuote: t('pillars-detail.pillars.5.impact-quote'),
    },
  ];

  const [activePillarId, setActivePillarId] = useState<string>('psychological');
  const activePillar = pillars.find((p) => p.id === activePillarId) ?? pillars[0];
  if (!activePillar) return null;
  const ActiveIcon = activePillar.icon;

  return (
    <section id="pillars" className="py-16 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e8892b]/15 px-3.5 py-1 text-xs font-bold text-[#e8892b]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{t('pillars-detail.s1.label1')}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            {t('pillars-detail.s1.title1')}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            {t('pillars-detail.s1.text1')}
          </p>
        </div>

        {/* Pillar Navigation Tabs */}
        <div className="mt-10 flex flex-wrap justify-center gap-2 sm:gap-3">
          {pillars.map((pillar) => {
            const Icon = pillar.icon;
            const isSelected = pillar.id === activePillarId;
            return (
              <button
                key={pillar.id}
                type="button"
                onClick={() => setActivePillarId(pillar.id)}
                className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-[#0f3d2e] text-white shadow-md scale-102 ring-2 ring-[#e8892b]/50'
                    : 'bg-white text-[#0f3d2e] border border-[#0f3d2e]/10 hover:bg-[#0f3d2e]/5'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${isSelected ? 'text-[#e8892b]' : 'text-[#0f3d2e]/70'}`}
                />
                <span>{pillar.name}</span>
              </button>
            );
          })}
        </div>

        {/* Active Pillar Showcase Detail Card */}
        <div className="mt-8 rounded-3xl border border-[#0f3d2e]/15 bg-white p-6 sm:p-10 shadow-lg">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left/Main Column: Definition & Competencies */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex items-center gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-inner text-white"
                  style={{ backgroundColor: activePillar.accentHex }}
                >
                  <ActiveIcon className="h-7 w-7" />
                </div>
                <div>
                  <span
                    className={`inline-block rounded-md px-2.5 py-0.5 text-xs font-semibold ${activePillar.badgeBg} ${activePillar.badgeColor}`}
                  >
                    {activePillar.subtitle}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0f3d2e] mt-1">
                    {activePillar.name}
                  </h3>
                </div>
              </div>

              <p className="text-sm sm:text-base leading-relaxed text-[#0f3d2e]/85 bg-[#faf8f5] rounded-2xl p-4 border border-[#0f3d2e]/10">
                {activePillar.description}
              </p>

              {/* Competencies */}
              <div>
                <h4 className="text-sm font-bold text-[#0f3d2e] mb-3 flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#e8892b]" />
                  <span>{t('pillars-detail.s1.label2')}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activePillar.competencies.map((comp) => (
                    <div
                      key={comp}
                      className="flex items-start gap-2.5 rounded-xl border border-[#0f3d2e]/10 bg-white p-3 text-xs sm:text-sm font-medium text-[#0f3d2e]"
                    >
                      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#0f3d2e]/10 text-[#0f3d2e]">
                        ✓
                      </span>
                      <span>{comp}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quote */}
              <div className="border-r-4 border-[#e8892b] bg-[#e8892b]/10 p-4 rounded-l-xl text-xs sm:text-sm italic text-[#0f3d2e]/90 font-medium">
                «{activePillar.impactQuote}»
              </div>
            </div>

            {/* Right Column: In Action (Coach Session + Daily Challenge) */}
            <div className="lg:col-span-5 space-y-5">
              {/* Coach Session card */}
              <div className="rounded-2xl border border-[#0f3d2e]/15 bg-[#faf8f5] p-5 shadow-xs">
                <div className="flex items-center gap-2.5 text-[#0f3d2e] font-bold text-sm mb-2">
                  <div className="h-2 w-2 rounded-full bg-[#0f3d2e]" />
                  <span>{t('pillars-detail.s1.label3')}</span>
                </div>
                <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                  {activePillar.sessionFocus}
                </p>
              </div>

              {/* Daily Challenge Card Preview */}
              <div className="rounded-2xl border-2 border-dashed border-[#e8892b]/40 bg-white p-5 shadow-xs relative overflow-hidden">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-[#e8892b] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{t('pillars-detail.s1.label4')}</span>
                  </span>
                  <span className="rounded-full bg-[#e8892b]/20 px-2.5 py-0.5 text-xs font-bold text-[#e8892b]">
                    +{activePillar.dailyChallengeExample.points} {t('pillars-detail.s1.label5')}
                  </span>
                </div>
                <h5 className="text-sm font-bold text-[#0f3d2e]">
                  {activePillar.dailyChallengeExample.title}
                </h5>
                <p className="mt-2 text-xs text-[#0f3d2e]/75 leading-relaxed">
                  {activePillar.dailyChallengeExample.description}
                </p>
                <div className="mt-4 pt-3 border-t border-[#0f3d2e]/10 flex items-center justify-between text-xs font-semibold text-[#0f3d2e]/90">
                  <span>{t('pillars-detail.s1.label6')}</span>
                  <span className="rounded-md bg-[#0f3d2e]/10 px-2 py-1 text-[#0f3d2e]">
                    🎖️ {activePillar.dailyChallengeExample.badge}
                  </span>
                </div>
              </div>

              {/* Interconnection Banner */}
              <div className="rounded-xl bg-[#0f3d2e] p-4 text-white text-xs leading-relaxed flex items-center gap-3">
                <Compass className="h-5 w-5 text-[#e8892b] shrink-0" />
                <p>{t('pillars-detail.s1.text2')}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Five Pillars Interlocking Summary */}
        <div className="mt-12 rounded-2xl bg-[#0f3d2e]/5 p-6 border border-[#0f3d2e]/10">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-center">
            {pillars.map((p, idx) => (
              <div key={p.id} className="p-2">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-xs text-[#0f3d2e] mb-2 font-bold text-xs">
                  {idx + 1}
                </div>
                <div className="text-xs font-bold text-[#0f3d2e]">{p.name}</div>
                <div className="text-[11px] text-[#0f3d2e]/65 mt-0.5 truncate">{p.subtitle}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
