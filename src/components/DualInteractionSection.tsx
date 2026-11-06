'use client';

import { CheckCircle2, Gamepad2, Sparkles, Trophy, Video } from 'lucide-react';
import { useState } from 'react';

export function DualInteractionSection() {
  // Interactive challenge simulation
  const [selectedScenarioOption, setSelectedScenarioOption] = useState<number | null>(null);
  const [points, setPoints] = useState(0);
  const [awarded, setAwarded] = useState(false);
  // قيمة العرض التوضيحي (نقاط إتمام التحدي اليومي كما في تصميم المنتج). الحقيقية من إعدادات النقاط في قاعدة البيانات.
  const COMPLETION_POINTS = 10;

  const scenario = {
    title: 'سيناريو تفاعلي: ماذا تفعل لو...؟',
    context:
      'أثناء استراحة المدرسة، رأيت زميلاً جديداً يجلس بمفرده ويبدو عليه الخجل والتردد في مشاركة الآخرين اللعب.',
    options: [
      {
        text: 'أذهب إليه بابتسامة، أعرفه بنفسي وأدعوه للمشاركة في فريقنا.',
        feedback: 'مبادرة لطيفة! الترحيب بالآخرين يبني الصداقة والثقة.',
      },
      {
        text: 'أراقب الموقف أولاً للتأكد إن كان يفضل الجلوس بمفرده أم يرغب في الحديث.',
        feedback:
          'ملاحظة جيدة! الانتباه لمشاعر الآخرين خطوة مهمة، ويمكنك بعدها أن تسأله بلطف إن كان يرغب في المشاركة.',
      },
      {
        text: 'أخبر المدرب أو المعلم المسؤول ليتولى هو دمجه مع الطلاب.',
        feedback:
          'اهتمامك بزميلك جميل! طلب المساعدة من شخص بالغ طريقة آمنة، ويمكنك أيضاً أن تلقي عليه التحية بنفسك.',
      },
    ],
  };

  const handleChooseScenario = (idx: number) => {
    if (awarded) return;
    setSelectedScenarioOption(idx);
    setPoints((prev) => prev + COMPLETION_POINTS);
    setAwarded(true);
  };

  const resetChallenge = () => {
    setSelectedScenarioOption(null);
    setAwarded(false);
  };

  return (
    <section
      id="dual-interaction"
      className="py-16 sm:py-24 bg-white/70 border-y border-[#0f3d2e]/10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#0f3d2e]/10 px-3.5 py-1 text-xs font-bold text-[#0f3d2e]">
            <Sparkles className="h-3.5 w-3.5 text-[#e8892b]" />
            <span>تجربة الطفل</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            منهجية التفاعل المزدوج
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            نموذج تعليمي مبتكر يتجاوز التعليم التقليدي: نجمع بين الدفء والتوجيه الإنساني في الجلسات
            الفردية الأسبوعية، وبين التعزيز والممارسة اليومية عبر التحدي اليومي داخل المنصة ونظام
            التلعيب.
          </p>
        </div>

        {/* Dual Interaction Comparison Grid */}
        <div className="mt-14 grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Card 1: Weekly Human Coaching Session */}
          <div className="rounded-3xl border-2 border-[#0f3d2e]/20 bg-white p-7 sm:p-9 shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f3d2e] text-[#e8892b]">
                  <Video className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-[#0f3d2e]/10 px-3 py-1 text-xs font-bold text-[#0f3d2e]">
                  التوجيه البشري المباشر
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                الجلسات الفردية الأسبوعية مع المدرب
              </h3>

              <div className="mt-4 flex items-center gap-3 text-xs sm:text-sm font-semibold text-[#e8892b] bg-[#e8892b]/10 p-3 rounded-xl">
                <span>⏱️ ٤٠ دقيقة أسبوعياً</span>
                <span>•</span>
                <span>👤 فردية ١:١ خاصة تماماً</span>
                <span>•</span>
                <span>🎯 مدرب تربوي معتمد</span>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#0f3d2e] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">محور الجلسة:</span> مناقشة المفاهيم
                    الحياتية، ممارسة المهارات واقعياً، حل المشكلات المعقدة، وتقديم الدعم العاطفي
                    والشخصي.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#0f3d2e] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">الأسلوب التربوي:</span> حوار موجه،
                    أنشطة تفاعلية، لعب أدوار (Role Playing)، وأمثلة حية تتناسب مع اهتمامات الطفل
                    وفئته العمرية.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#0f3d2e] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">المخرجات:</span> تسجيل تقرير أداء
                    الجلسة لولي الأمر وتحديد مهام وتحديات الأسبوع التالي.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#0f3d2e]/10 text-xs text-[#0f3d2e]/70 flex items-center justify-between">
              <span>غرفة فيديو خاصة</span>
              <span className="font-bold text-[#0f3d2e]">الأمان أولاً</span>
            </div>
          </div>

          {/* Card 2: Daily Challenge & Gamification */}
          <div className="rounded-3xl border-2 border-[#e8892b]/30 bg-white p-7 sm:p-9 shadow-md flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e8892b] text-white">
                  <Sparkles className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-[#e8892b]/15 px-3 py-1 text-xs font-bold text-[#e8892b]">
                  التحدي اليومي والتلعيب
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                التحدي اليومي داخل المنصة والتلعيب
              </h3>

              <div className="mt-4 flex items-center gap-3 text-xs sm:text-sm font-semibold text-[#0f3d2e] bg-[#0f3d2e]/10 p-3 rounded-xl">
                <span>⚡ تحدٍّ يومي قصير</span>
                <span>•</span>
                <span>🎮 نظام تلعيب ونقاط وشارات</span>
                <span>•</span>
                <span>🌱 تعزيز الاستمرارية</span>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#e8892b] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">تعزيز التعلم:</span> تحديات يومية
                    قصيرة تظهر للطفل داخل المنصة مع إشعار داخل المنصة لولي الأمر، تعزز ما تدرب عليه
                    في الجلسة وتطبق المفاهيم في حياته الواقعية.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#e8892b] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">التلعيب (Gamification):</span> نقاط
                    وشارات ومستويات تحفيزية تحافظ على حماس الطفل وشغفه بالاستمرار والممارسة.
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <div className="h-2 w-2 rounded-full bg-[#e8892b] mt-2 shrink-0" />
                  <p className="text-xs sm:text-sm text-[#0f3d2e]/80 leading-relaxed">
                    <span className="font-bold text-[#0f3d2e]">الأسئلة التفاعلية:</span> صح وخطأ،
                    اختيار من متعدد، ومواقف «ماذا تفعل لو...؟» لقياس الاستيعاب الحقيقي.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#0f3d2e]/10 text-xs text-[#0f3d2e]/70 flex items-center justify-between">
              <span>تحفيز إيجابي دون إدمان شاشات</span>
              <span className="font-bold text-[#e8892b]">تطبيق يومي مركز</span>
            </div>
          </div>
        </div>

        {/* Live Interactive Challenge Preview Showcase */}
        <div className="mt-14 rounded-3xl border border-[#0f3d2e]/15 bg-linear-to-b from-[#faf8f5] to-white p-6 sm:p-10 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#0f3d2e]/10">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-[#e8892b] mb-1">
                <Gamepad2 className="h-4 w-4" />
                <span>محاكاة توضيحية لتجربة التحدي اليومي داخل المنصة (ليست بيانات حقيقية)</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">
                جرّب تحدي اليوم: سيناريو «ماذا تفعل لو...؟»
              </h3>
            </div>

            {/* Gamification Status Bar */}
            <div className="flex items-center gap-4 bg-white px-4 py-2.5 rounded-2xl border border-[#0f3d2e]/10 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0f3d2e]">
                <Trophy className="h-4 w-4 text-[#e8892b]" />
                <span>
                  نقاط المحاكاة: <strong className="text-[#e8892b] font-black">{points}</strong>{' '}
                  نقطة
                </span>
              </div>
              <div className="h-4 w-px bg-[#0f3d2e]/20" />
              <div className="text-xs text-[#0f3d2e]/80 font-medium">مثال توضيحي</div>
            </div>
          </div>

          <div className="mt-6">
            <div className="rounded-2xl bg-white p-5 border border-[#0f3d2e]/10 shadow-xs mb-6">
              <span className="inline-block rounded-md bg-[#e8892b]/15 px-2.5 py-0.5 text-xs font-bold text-[#e8892b] mb-2">
                {scenario.title}
              </span>
              <p className="text-sm sm:text-base font-semibold text-[#0f3d2e] leading-relaxed">
                {scenario.context}
              </p>
            </div>

            {/* Options */}
            <div className="grid grid-cols-1 gap-3">
              {scenario.options.map((opt, idx) => {
                const isSelected = selectedScenarioOption === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleChooseScenario(idx)}
                    disabled={awarded}
                    className={`flex items-start text-right justify-between gap-4 rounded-2xl p-4 text-xs sm:text-sm font-medium transition-all ${
                      isSelected
                        ? 'border-2 border-[#e8892b] bg-[#e8892b]/10 text-[#0f3d2e] shadow-xs'
                        : 'border border-[#0f3d2e]/15 bg-white text-[#0f3d2e] hover:border-[#0f3d2e]/40 hover:bg-[#faf8f5]'
                    } ${awarded ? 'cursor-default' : 'cursor-pointer'}`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0f3d2e]/10 text-xs font-bold text-[#0f3d2e] mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="leading-relaxed">{opt.text}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Feedback when answered */}
            {awarded && selectedScenarioOption !== null && (
              <div className="mt-6 rounded-2xl bg-[#0f3d2e] p-6 text-white text-right space-y-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 text-[#e8892b]">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold">
                      في هذه المحاكاة: أُتمّ التحدي وحصلتَ على +{COMPLETION_POINTS} نقاط!
                    </h4>
                    <p className="text-xs text-white/80">
                      في «رائد» تُمنح النقاط على إتمام التحدي لا على نوع الإجابة، وتُمنح الشارات
                      بحسب الإنجازات المتراكمة.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-white/10 p-4 text-xs sm:text-sm text-white/95 leading-relaxed">
                  <span className="font-bold text-[#e8892b]">إضاءة التحدي التربوية: </span>
                  {scenario.options[selectedScenarioOption]?.feedback}
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={resetChallenge}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#e8892b] px-4 py-2 text-xs font-bold text-white hover:bg-[#d3751a] cursor-pointer"
                  >
                    <span>جرّب اختياراً آخر</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
