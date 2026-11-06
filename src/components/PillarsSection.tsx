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

export function PillarsSection() {
  const pillars: PillarData[] = [
    {
      id: 'psychological',
      name: 'المحور النفسي',
      subtitle: 'الوعي الذاتي، المشاعر، والمرونة النفسية',
      icon: Brain,
      color: 'bg-emerald-50 text-[#0f3d2e]',
      borderColor: 'border-emerald-200',
      badgeBg: 'bg-emerald-100',
      badgeColor: 'text-emerald-900',
      accentHex: '#0f3d2e',
      description:
        'تعزيز الوعي الذاتي، إدارة المشاعر وتسميتها بدقة، بناء الثقة بالنفس، اكتساب المرونة النفسية، والتعامل الشجاع مع التحديات والإحباطات دون انكسار.',
      competencies: [
        'الوعي الذاتي وتسمية المشاعر بدقة',
        'التحكم في الغضب وإدارة التوتر والانفعالات',
        'بناء الثقة الواقعية بالنفس وتقدير الذات',
        'المرونة النفسية وتقبّل الفشل كخطوة للتعلم',
        'مواجهة المخاوف وتحدي منطقة الراحة',
      ],
      sessionFocus:
        'يساعد المدرب الطفل على استكشاف مشاعره خلال مواقف الأسبوع الواقعية، وتحليل أسبابها عبر لعب الأدوار والأسئلة التأملية.',
      dailyChallengeExample: {
        title: 'تمرين «مرآة المشاعر»',
        description: 'سجّل في دفترك ٣ مواقف أثارت انفعالك هذا الأسبوع وكيف استعدت هدوءك وتوازنك.',
        points: 15,
        badge: 'شارة الثبات الانفعالي',
      },
      impactQuote:
        'الطفل الذي يعرف مشاعره ويتحكم بها يملك درعاً يحميه من التنمر والتردد مدى الحياة.',
    },
    {
      id: 'social',
      name: 'المحور الاجتماعي',
      subtitle: 'التواصل الفعّال، القيادة، وحل النزاعات',
      icon: Users,
      color: 'bg-amber-50 text-amber-900',
      borderColor: 'border-amber-200',
      badgeBg: 'bg-amber-100',
      badgeColor: 'text-amber-900',
      accentHex: '#e8892b',
      description:
        'تطوير مهارات التواصل الإنساني، بناء العلاقات الصحية مع الأقران والأسرة، مهارات حل النزاعات بالحوار، ممارسة القيادة المسؤولة، والمشاركة المجتمعية الإيجابية.',
      competencies: [
        'الاستماع النشط واحترام وجهات النظر الأخرى',
        'التعبير عن الرأي بلباقة وبدون عدوانية',
        'حل الخلافات ومهارات التفاوض الذكي',
        'المبادرة والقيادة وروح العمل الجماعي',
        'العطاء والتطوع وخدمة المحيط والأسرة',
      ],
      sessionFocus:
        'محاكاة مواقف اجتماعية مثل التعرف على أصدقاء جدد، أو التعامل مع خلاف في الملعب، وتدريب الطفل على اتخاذ موقف متزن.',
      dailyChallengeExample: {
        title: 'مبادرة «صانع الوفاق»',
        description:
          'استمع اليوم باهتمام كامل لأحد أفراد أسرتك دون مقاطعة، ثم لخّص ما قاله بابتسامة.',
        points: 20,
        badge: 'وسام المستمع البارع',
      },
      impactQuote:
        'المهارات الاجتماعية تصنع قائداً محبوباً يحسن التعامل مع الناس ويبني شبكة دعم حقيقية.',
    },
    {
      id: 'values',
      name: 'المحور الديني والقيمي',
      subtitle: 'الأخلاق، الهوية، الأمانة، والمسؤولية',
      icon: ShieldCheck,
      color: 'bg-teal-50 text-teal-900',
      borderColor: 'border-teal-200',
      badgeBg: 'bg-teal-100',
      badgeColor: 'text-teal-900',
      accentHex: '#185c46',
      description:
        'ترسيخ القيم الأخلاقية الأصيلة، الاعتزاز بالهوية العربية والإسلامية، تنمية حس المسؤولية الفردية والاجتماعية، والالتزام بالصدق والأمانة والوفاء بالمبادئ الإيجابية. هذا المحور مبني على المرجعية الإسلامية، ويُقدَّم بأسلوب تربوي هادئ يناسب عمر الطفل.',
      competencies: [
        'الصدق والأمانة في القول والعمل',
        'بر الوالدين وحسن معاملة الكبار والصغار',
        'الاعتزاز بالهوية وثقافة الأمة',
        'استشعار مراقبة الذات ودافع الضمير الداخلي',
        'الوفاء بالعهود والشعور بالمسؤولية المجتمعية',
      ],
      sessionFocus:
        'استخلاص الدروس من قصص وسير القدوة الملهمة، وربط المبادئ الأخلاقية بسلوكيات الطفل اليومية في البيت والمدرسة.',
      dailyChallengeExample: {
        title: 'موقف «أمانة السر والعهد»',
        description:
          'سيناريو تفاعلي: ماذا تفعل لو وجدت أداة لزميلك دون أن يراك أحد؟ اختر التصرف القيمي الأمثل.',
        points: 15,
        badge: 'شارة الصادق الأمين',
      },
      impactQuote:
        'القيم هي البوصلة الثابتة؛ إذا ترسخت داخل الطفل، قادته تلقائياً للاختيار الصحيح حتى حين يغيب الرقيب.',
    },
    {
      id: 'health',
      name: 'المحور الصحي',
      subtitle: 'العادات البدنية والذهنية، التغذية، والنشاط',
      icon: Activity,
      color: 'bg-rose-50 text-rose-900',
      borderColor: 'border-rose-200',
      badgeBg: 'bg-rose-100',
      badgeColor: 'text-rose-900',
      accentHex: '#be123c',
      description:
        'غرس العادات الصحية المستدامة جسدياً وذهنياً، التغذية السليمة، النظافة الشخصية، إدارة وقت الشاشات، وأهمية النشاط البدني والحيوية اليومية.',
      competencies: [
        'تنظيم النوم والاستيقاظ المبكر بنشاط',
        'التغذية الصحية المتوازنة وشرب الماء الكافي',
        'التوازن بين الأجهزة الذكية والحركة الواقعية',
        'المحافظة على النظافة وترتيب البيئة المحيطة',
        'ممارسة نشاط حركي أو رياضي منتظم',
      ],
      sessionFocus:
        'مراجعة روتين الطفل اليومي، ووضع خطة عملية بالتعاون معه لاكتساب عادة صحية جديدة خطوة بخطوة.',
      dailyChallengeExample: {
        title: 'ساعة الحيوية «بدون شاشات»',
        description:
          'ابتعد عن أي شاشة لمدة ساعة كاملة بعد العصر واستبدلها بنشاط حركي أو قراءة كتاب.',
        points: 15,
        badge: 'وسام الطاقة الذهبية',
      },
      impactQuote:
        'العقل السليم في الجسم السليم؛ لا يمكن لطفل أن يُبدع وينجز وهو مجهد بدنياً أو مستهلك ذهنياً أمام الشاشات.',
    },
    {
      id: 'personal',
      name: 'المحور الشخصي',
      subtitle: 'التفكير النقدي، حل المشكلات، وإدارة الوقت',
      icon: UserCheck,
      color: 'bg-indigo-50 text-indigo-900',
      borderColor: 'border-indigo-200',
      badgeBg: 'bg-indigo-100',
      badgeColor: 'text-indigo-900',
      accentHex: '#4338ca',
      description:
        'تنمية مهارات التفكير النقدي والتحليلي، مهارات حل المشكلات المنهجية، اتخاذ القرارات السليمة، تنظيم الوقت الذاتي، وتحديد الأهداف ومتابعة إنجازها.',
      competencies: [
        'التفكير النقدي وعدم قبول المعلومات بسذاجة',
        'خطوات حل المشكلات المعقدة وتقسيمها',
        'اتخاذ القرارات وتحمل مسؤولية الاختيار',
        'إدارة الوقت وترتيب الأولويات اليومية',
        'وضع الأهداف الذكية (SMART) ومتابعة التقدم',
      ],
      sessionFocus:
        'تدريب الطالب على تخطيط أسبوعه الدراسي والمهاري، وتفكيك مشكلة واقعية واجهته إلى خيارات وبدائل.',
      dailyChallengeExample: {
        title: 'خريطة «أهدافي للأسبوع»',
        description: 'حدد هدفين رئيسيين لهذا الأسبوع وضع لكل منهما ٣ خطوات تنفيذية محددة بوقت.',
        points: 20,
        badge: 'وسام المخطط الماهر',
      },
      impactQuote:
        'مهارات التفكير وإدارة الذات هي التي تحول الطفل من متلقٍ سلبي إلى صانع أثر ومبادر.',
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
            <span>منهجية رائد</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            المحاور الأساسية للتنمية (الركائز الخمس)
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            تعتمد منهجية «رائد» على خمسة محاور رئيسية تكاملية تعمل معاً كمنظومة متناغمة لتكوين شخصية
            متوازنة، قوية ومستقرة للأطفال والمراهقين.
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
                  <span>الكفاءات والمهارات المستهدفة في هذا المحور:</span>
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
                  <span>تطبيق المحور في جلسة المدرب الأسبوعية:</span>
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
                    <span>نموذج التحدي اليومي داخل المنصة</span>
                  </span>
                  <span className="rounded-full bg-[#e8892b]/20 px-2.5 py-0.5 text-xs font-bold text-[#e8892b]">
                    +{activePillar.dailyChallengeExample.points} نقطة
                  </span>
                </div>
                <h5 className="text-sm font-bold text-[#0f3d2e]">
                  {activePillar.dailyChallengeExample.title}
                </h5>
                <p className="mt-2 text-xs text-[#0f3d2e]/75 leading-relaxed">
                  {activePillar.dailyChallengeExample.description}
                </p>
                <div className="mt-4 pt-3 border-t border-[#0f3d2e]/10 flex items-center justify-between text-xs font-semibold text-[#0f3d2e]/90">
                  <span>المكافأة المستحقة:</span>
                  <span className="rounded-md bg-[#0f3d2e]/10 px-2 py-1 text-[#0f3d2e]">
                    🎖️ {activePillar.dailyChallengeExample.badge}
                  </span>
                </div>
              </div>

              {/* Interconnection Banner */}
              <div className="rounded-xl bg-[#0f3d2e] p-4 text-white text-xs leading-relaxed flex items-center gap-3">
                <Compass className="h-5 w-5 text-[#e8892b] shrink-0" />
                <p>
                  المحاور الخمسة متضافرة؛ تفوق الطفل في محور يعزز تقدمه في باقي المحاور بتوجيه
                  المدرب.
                </p>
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
