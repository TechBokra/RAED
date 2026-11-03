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

export function AssessmentJourneySection() {
  const steps = [
    {
      num: '٠١',
      title: 'الاختبار التقديمي التفاعلي',
      channel: 'تحدٍّ يومي قصير',
      icon: Target,
      description:
        'تقييم أولي مشوق لنقاط القوة والتحديات في المحاور الخمسة من خلال سيناريوهات تفاعلية، مع استكشاف الذكاءات المتعددة للطفل.',
      badge: 'تحدٍّ تفاعلي للطفل',
    },
    {
      num: '٠٢',
      title: 'استبيان تقييم ولي الأمر',
      channel: 'نموذج ولي الأمر',
      icon: FileText,
      description:
        'جمع رؤى تفصيلية وأصيلة من الأسرة حول سلوك الطفل، اهتماماته، بيئته المنزلية والمدرسية، والتحديات اليومية.',
      badge: 'شراكة أسرية موثوقة',
    },
    {
      num: '٠٣',
      title: 'الملاحظة الأولية للمدرب',
      channel: 'الجلسة التعريفية الحية',
      icon: UserCheck,
      description:
        'يقوم المدرب التربوي برصد سلوك الطفل وتفاعله العفوي ولغة جسده أثناء الجلسة الأولى لتسجيل ملاحظات مهنية دقيقة.',
      badge: 'تقييم مهني بشري',
    },
    {
      num: '٠٤',
      title: 'الدمج والتحليل وتصميم المسار',
      channel: 'الملف الفردي المخصص',
      icon: Cpu,
      description:
        'دمج المصادر الثلاثة لبناء بروفايل شامل للطفل، تحديد الأولويات التربوية، ورسم الخطة الأسبوعية المرنة المتكيفة.',
      badge: 'خطة مخصصة ١٠٠٪',
    },
  ];

  // Interactive Mini Simulator
  const sampleQuestions: DiagnosticQuestion[] = [
    {
      id: 1,
      question: 'عندما يواجه طفلك موقفاً خسر فيه لعبة جماعية مع أقرانه، كيف يتصرف غالباً؟',
      context: 'قياس المرونة النفسية وضبط الانفعالات (المحور النفسي والاجتماعي)',
      options: [
        {
          text: 'يغضب بشدة وينسحب أو يلوم الآخرين على الخسارة',
          pillar: 'المحور النفسي',
          insight: 'يحتاج لتعزيز إدارة المشاعر وتقبل الفشل بمرونة واستثمار الخطأ للتعلم.',
        },
        {
          text: 'يحزن قليلاً ثم يهنئ الفائز ويطلب إعادة المحاولة',
          pillar: 'المحور النفسي والاجتماعي',
          insight: 'نقطة قوة ممتازة في الروح الرياضية والثبات، يمكن استثمارها في بناء روح القيادة.',
        },
        {
          text: 'يحاول مناقشة القواعد والتفاوض بهدوء لفهم ما حدث',
          pillar: 'المحور الشخصي والاجتماعي',
          insight: 'يمتلك ذكاءً تحليلياً وتفاوضياً عالياً يحتاج لتوجيه إيجابي دون تصادم.',
        },
      ],
    },
    {
      id: 2,
      question: 'كيف يتعامل طفلك مع مهمة جديدة أو مشروع مدرسي غير معتاد؟',
      context: 'قياس المبادرة والتفكير النقدي وإدارة الوقت (المحور الشخصي)',
      options: [
        {
          text: 'يتردد ويطلب مساعدة الكبار في كل خطوة خشية الخطأ',
          pillar: 'المحور النفسي والشخصي',
          insight: 'التركيز على بناء الثقة بالنفس وتجربة الخطوات الصغيرة باستقلالية.',
        },
        {
          text: 'يتحمس ويبدأ بالتخطيط ووضع الأفكار بنفسه',
          pillar: 'المحور الشخصي',
          insight: 'يمتلك زمام المبادرة والتفكير المستقل، يُدعم بمهارات إدارة الأولويات.',
        },
        {
          text: 'يشارك أصدقاءه أو إخوته لتنفيذها معاً بروح الفريق',
          pillar: 'المحور الاجتماعي',
          insight: 'ذكاء اجتماعي وتعاوني بارز، يوجّه نحو مهارات قيادة الفريق وتوزيع الأدوار.',
        },
      ],
    },
    {
      id: 3,
      question: 'ما هي عادته اليومية عند انتهاء اليوم الدراسي وعودته إلى المنزل؟',
      context: 'قياس التوازن الصحي وتنظيم الوقت (المحور الصحي والشخصي)',
      options: [
        {
          text: 'يتجه مباشرة للشاشات الإلكترونية لفترات طويلة دون تنظيم',
          pillar: 'المحور الصحي',
          insight: 'يحتاج لبناء بدائل حركية ممتعة وبرنامج متدرج لإدارة وقت الشاشات.',
        },
        {
          text: 'يرتب أدواته ويأخذ وجبته ثم ينظم وقته بين اللعب والواجبات',
          pillar: 'المحور الصحي والشخصي',
          insight: 'وعي تنظيمي ممتاز يستحق التعزيز المستمر ونقاط إضافية في رصيد التحديات.',
        },
        {
          text: 'يشارك الأسرة تفاصيل يومه ويحب التحدث عما واجهه',
          pillar: 'المحور الاجتماعي والقيمي',
          insight: 'ارتباط أسري دافئ يعزز القيم وأمانة الحوار والمصارحة.',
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
            <span>البندان الثالث والرابع</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            عملية التقييم وتصميم المسار
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            لا نؤمن بالحلول الجاهزة الموحدة. تبدأ رحلة كل طفل في «رائد» بتقييم ثلاثي الأبعاد يُدمج
            فيه صوت الطفل، ورؤية الأسرة، وملاحظة المدرب المتخصص.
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
              <span>ركائز تصميم المسار التدريبي الفردي</span>
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-white/80 leading-relaxed">
              بناءً على التقييم الشامل، يُبنى مسار تدريبي مخصص يرتكز على ٣ مبادئ ديناميكية:
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">١. تحديد الأولويات</div>
              <h4 className="text-sm font-bold mb-2">استثمار القوة وعلاج الاحتياج</h4>
              <p className="text-xs text-white/80 leading-relaxed">
                التركيز على الجوانب التي تتطلب تطويراً، مع الانطلاق من نقاط قوة الطفل وذكاءاته
                المتعددة لمنحه شعوراً دائماً بالإنجاز.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">
                ٢. الخطة الأسبوعية المتزامنة
              </div>
              <h4 className="text-sm font-bold mb-2">ربط الجلسة بالتطبيق اليومي</h4>
              <p className="text-xs text-white/80 leading-relaxed">
                تحديد موضوع الجلسة الحية مع المدرب وربط التحدي اليومي داخل المنصة مباشرة بموضوع
                الأسبوع.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs">
              <div className="text-xs font-bold text-[#e8892b] mb-1">
                ٣. المرونة والتكيف المستمر
              </div>
              <h4 className="text-sm font-bold mb-2">مسار حي غير جامد</h4>
              <p className="text-xs text-white/80 leading-relaxed">
                المسار ليس قالباً جامداً؛ بل يتكيف أسبوعياً وفق سرعة استيعاب الطفل وملاحظات المدرب
                ومستجدات الأسرة.
              </p>
            </div>
          </div>
        </div>

        {/* Interactive Simulator Card */}
        <div className="mt-16 rounded-3xl border border-[#0f3d2e]/15 bg-white p-6 sm:p-10 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#0f3d2e]/10">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#e8892b]/15 px-3 py-0.5 text-xs font-bold text-[#e8892b] mb-1">
                <HelpCircle className="h-3.5 w-3.5" />
                <span>تجربة تفاعلية حية</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                محاكي التقييم الاستكشافي المبدئي
              </h3>
              <p className="text-xs sm:text-sm text-[#0f3d2e]/70">
                جرب نموذجاً مصغراً لكيفية تحليل استجابات الطفل لتحديد المحور وتوصيات المسار الفردي.
                هذه محاكاة توضيحية ولا تُعدّ تقييماً فعلياً ولا تشخيصاً.
              </p>
            </div>

            <button
              type="button"
              onClick={handleResetSimulator}
              className="inline-flex items-center gap-2 self-start sm:self-auto rounded-xl border border-[#0f3d2e]/15 px-3 py-2 text-xs font-semibold text-[#0f3d2e] hover:bg-[#0f3d2e]/5 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[#e8892b]" />
              <span>إعادة التجربة</span>
            </button>
          </div>

          {!isCompleted ? (
            <div className="mt-8 space-y-6">
              {/* Progress */}
              <div className="flex items-center justify-between text-xs font-bold text-[#0f3d2e]">
                <span>
                  الموقف {currentQIndex + 1} من {sampleQuestions.length}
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
                    اكتملت المحاكاة المبدئية بنجاح!
                  </h4>
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/75">
                    إليك نظرة على كيفية قيام خوارزمية التقييم والمدرب التربوي بتحليل هذه الإجابات
                    لتخصيص الخطة:
                  </p>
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
                          سؤال {q.id}: {q.context}
                        </span>
                        <span className="rounded-full bg-[#e8892b]/15 px-2.5 py-0.5 text-xs font-bold text-[#e8892b]">
                          المحور: {chosenOpt.pillar}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#0f3d2e]/70 mb-2">
                        الخيار المحدد: «{chosenOpt.text}»
                      </p>
                      <div className="rounded-xl bg-[#faf8f5] p-3 text-xs text-[#0f3d2e] border-r-3 border-[#0f3d2e]">
                        <span className="font-bold">رؤية التحليل وتوجيه الخطة: </span>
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
                  <span>تجربة خيارات أخرى</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
