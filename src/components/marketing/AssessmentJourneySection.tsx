'use client';

import {
  CheckCircle2,
  Compass,
  Cpu,
  FileText,
  HelpCircle,
  RefreshCw,
  Sparkles,
  Target,
  UserCheck,
} from 'lucide-react';
import { useState } from 'react';

import { bag, type TextBag } from '@/lib/site-texts/bag';

interface DiagnosticQuestion {
  id: number;
  question: string;
  context: string;
  options: {
    text: string;
    pillar: string;
    insight: string;
  }[];
}

export function AssessmentJourneySection({ texts }: { texts: TextBag }) {
  const t = bag(texts);
  const steps = [
    {
      num: '٠١',
      title: t('journey.steps.1.title'),
      channel: t('journey.steps.1.channel'),
      icon: Target,
      description: t('journey.steps.1.description'),
      badge: t('journey.steps.1.badge'),
    },
    {
      num: '٠٢',
      title: t('journey.steps.2.title'),
      channel: t('journey.steps.2.channel'),
      icon: FileText,
      description: t('journey.steps.2.description'),
      badge: t('journey.steps.2.badge'),
    },
    {
      num: '٠٣',
      title: t('journey.steps.3.title'),
      channel: t('journey.steps.3.channel'),
      icon: UserCheck,
      description: t('journey.steps.3.description'),
      badge: t('journey.steps.3.badge'),
    },
    {
      num: '٠٤',
      title: t('journey.steps.4.title'),
      channel: t('journey.steps.4.channel'),
      icon: Cpu,
      description: t('journey.steps.4.description'),
      badge: t('journey.steps.4.badge'),
    },
  ];

  // Interactive Mini Simulator
  const sampleQuestions: DiagnosticQuestion[] = [
    {
      id: 1,
      question: t('journey.sample-questions.1.question'),
      context: t('journey.sample-questions.1.context'),
      options: [
        {
          text: t('journey.sample-questions.1.options.1.text'),
          pillar: t('journey.sample-questions.1.options.1.pillar'),
          insight: t('journey.sample-questions.1.options.1.insight'),
        },
        {
          text: t('journey.sample-questions.1.options.2.text'),
          pillar: t('journey.sample-questions.1.options.2.pillar'),
          insight: t('journey.sample-questions.1.options.2.insight'),
        },
        {
          text: t('journey.sample-questions.1.options.3.text'),
          pillar: t('journey.sample-questions.1.options.3.pillar'),
          insight: t('journey.sample-questions.1.options.3.insight'),
        },
      ],
    },
    {
      id: 2,
      question: t('journey.sample-questions.2.question'),
      context: t('journey.sample-questions.2.context'),
      options: [
        {
          text: t('journey.sample-questions.2.options.1.text'),
          pillar: t('journey.sample-questions.2.options.1.pillar'),
          insight: t('journey.sample-questions.2.options.1.insight'),
        },
        {
          text: t('journey.sample-questions.2.options.2.text'),
          pillar: t('journey.sample-questions.2.options.2.pillar'),
          insight: t('journey.sample-questions.2.options.2.insight'),
        },
        {
          text: t('journey.sample-questions.2.options.3.text'),
          pillar: t('journey.sample-questions.2.options.3.pillar'),
          insight: t('journey.sample-questions.2.options.3.insight'),
        },
      ],
    },
    {
      id: 3,
      question: t('journey.sample-questions.3.question'),
      context: t('journey.sample-questions.3.context'),
      options: [
        {
          text: t('journey.sample-questions.3.options.1.text'),
          pillar: t('journey.sample-questions.3.options.1.pillar'),
          insight: t('journey.sample-questions.3.options.1.insight'),
        },
        {
          text: t('journey.sample-questions.3.options.2.text'),
          pillar: t('journey.sample-questions.3.options.2.pillar'),
          insight: t('journey.sample-questions.3.options.2.insight'),
        },
        {
          text: t('journey.sample-questions.3.options.3.text'),
          pillar: t('journey.sample-questions.3.options.3.pillar'),
          insight: t('journey.sample-questions.3.options.3.insight'),
        },
      ],
    },
  ];

  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [isCompleted, setIsCompleted] = useState(false);

  const handleSelectOption = (qId: number, optIndex: number) => {
    const updated = { ...selectedAnswers, [qId]: optIndex };
    setSelectedAnswers(updated);

    if (currentQIndex < sampleQuestions.length - 1) {
      setCurrentQIndex(currentQIndex + 1);
    } else {
      setIsCompleted(true);
    }
  };

  const handleResetSimulator = () => {
    setSelectedAnswers({});
    setCurrentQIndex(0);
    setIsCompleted(false);
  };

  const currentQ = sampleQuestions[currentQIndex];
  if (!currentQ) return null;

  return (
    <section id="assessment" className="py-16 sm:py-24 bg-[#faf8f5]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0f3d2e]/10 px-3.5 py-1 text-xs font-bold text-[#0f3d2e]">
            <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
            <span>{t('journey.s1.label1')}</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            {t('journey.s1.title1')}
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            {t('journey.s1.text1')}
          </p>
        </div>

        {/* 4 Steps Timeline / Process Cards */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="relative flex flex-col justify-between rounded-3xl border border-[#0f3d2e]/10 bg-white p-6 shadow-xs transition-all hover:shadow-md hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="text-2xl font-black text-[#e8892b]">{step.num}</span>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0f3d2e]/10 text-[#0f3d2e]">
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <span className="inline-block rounded-md bg-[#faf8f5] px-2.5 py-0.5 text-[11px] font-bold text-[#0f3d2e]/80 border border-[#0f3d2e]/10 mb-2">
                    {step.channel}
                  </span>
                  <h3 className="text-base font-bold text-[#0f3d2e] mb-2">{step.title}</h3>
                  <p className="text-xs text-[#0f3d2e]/75 leading-relaxed">{step.description}</p>
                </div>

                <div className="mt-6 pt-3 border-t border-[#0f3d2e]/10">
                  <span className="text-[11px] font-semibold text-[#e8892b]">{step.badge}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Path Design Pillars: 3 Principles */}
        <div className="mt-12 rounded-3xl bg-linear-to-r from-[#0f3d2e] to-[#195e47] p-8 text-white shadow-md">
          <div className="max-w-3xl">
            <h3 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5">
              <Compass className="h-6 w-6 text-[#e8892b]" />
              <span>{t('journey.s1.label2')}</span>
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
              {t('journey.s1.text2')}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">{t('journey.s1.text3')}</div>
              <h4 className="text-sm font-bold mb-2">{t('journey.s1.heading1')}</h4>
              <p className="text-xs text-white/80 leading-relaxed">{t('journey.s1.text4')}</p>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">{t('journey.s1.text5')}</div>
              <h4 className="text-sm font-bold mb-2">{t('journey.s1.heading2')}</h4>
              <p className="text-xs text-white/80 leading-relaxed">{t('journey.s1.text6')}</p>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">{t('journey.s1.text7')}</div>
              <h4 className="text-sm font-bold mb-2">{t('journey.s1.heading3')}</h4>
              <p className="text-xs text-white/80 leading-relaxed">{t('journey.s1.text8')}</p>
            </div>
          </div>
        </div>

        {/* Interactive Simulator Card */}
        <div className="mt-16 rounded-3xl border border-[#0f3d2e]/15 bg-white p-6 sm:p-10 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#0f3d2e]/10">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e8892b]/15 px-3 py-0.5 text-xs font-bold text-[#e8892b] mb-1">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>{t('journey.s1.label3')}</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                {t('journey.s1.heading4')}
              </h3>
              <p className="text-xs sm:text-sm text-[#0f3d2e]/70">{t('journey.s1.text9')}</p>
            </div>

            <button
              type="button"
              onClick={handleResetSimulator}
              className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl border border-[#0f3d2e]/15 px-3 py-2 text-xs font-semibold text-[#0f3d2e] hover:bg-[#0f3d2e]/5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#e8892b]" />
              <span>{t('journey.s1.label4')}</span>
            </button>
          </div>

          {!isCompleted ? (
            <div className="mt-8 space-y-6">
              {/* Progress */}
              <div className="flex items-center justify-between text-xs font-bold text-[#0f3d2e]">
                <span>
                  {t('journey.s1.label5')} {currentQIndex + 1} {t('journey.s1.label6')}{' '}
                  {sampleQuestions.length}
                </span>
                <span className="text-[#e8892b]">{currentQ.context}</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#0f3d2e]/10 overflow-hidden">
                <div
                  className="h-full bg-[#e8892b] transition-all duration-300"
                  style={{ width: `${((currentQIndex + 1) / sampleQuestions.length) * 100}%` }}
                />
              </div>

              {/* Question */}
              <div className="rounded-2xl bg-[#faf8f5] p-5 border border-[#0f3d2e]/10">
                <p className="text-base sm:text-lg font-bold text-[#0f3d2e] leading-relaxed">
                  {currentQ.question}
                </p>
              </div>

              {/* Options */}
              <div className="grid grid-cols-1 gap-3">
                {currentQ.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(currentQ.id, idx)}
                    className="flex items-start text-right gap-3.5 rounded-2xl border border-[#0f3d2e]/15 bg-white p-4 text-xs sm:text-sm font-medium text-[#0f3d2e] transition-all hover:border-[#e8892b] hover:bg-[#e8892b]/5 hover:shadow-xs cursor-pointer"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0f3d2e]/10 text-xs font-bold text-[#0f3d2e] mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{opt.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mt-8 space-y-6 text-right">
              <div className="rounded-2xl bg-[#0f3d2e]/5 p-6 border border-[#0f3d2e]/10 text-center sm:text-right flex flex-col sm:flex-row items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0f3d2e] text-white">
                  <CheckCircle2 className="h-6 w-6 text-[#e8892b]" />
                </div>
                <div>
                  <h4 className="text-base sm:text-lg font-bold text-[#0f3d2e]">
                    {t('journey.s1.heading5')}
                  </h4>
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/75">{t('journey.s1.text10')}</p>
                </div>
              </div>

              <div className="space-y-3">
                {sampleQuestions.map((q) => {
                  const chosenIdx = selectedAnswers[q.id] ?? 0;
                  const chosenOpt = q.options[chosenIdx];
                  if (!chosenOpt) return null;
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[#0f3d2e]/10 bg-white p-4 sm:p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-bold text-[#0f3d2e]/80">
                          {t('journey.s1.label7')} {q.id}: {q.context}
                        </span>
                        <span className="rounded-full bg-[#e8892b]/15 px-2.5 py-0.5 text-xs font-bold text-[#e8892b]">
                          {t('journey.s1.label8')} {chosenOpt.pillar}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#0f3d2e]/70 mb-2">
                        {t('journey.s1.text11')}
                        {chosenOpt.text}»
                      </p>
                      <div className="rounded-xl bg-[#faf8f5] p-3 text-xs text-[#0f3d2e] border-r-3 border-[#0f3d2e]">
                        <span className="font-bold">{t('journey.s1.label9')} </span>
                        {chosenOpt.insight}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={handleResetSimulator}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0f3d2e] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#195e47] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-[#e8892b]" />
                  <span>{t('journey.s1.label10')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
