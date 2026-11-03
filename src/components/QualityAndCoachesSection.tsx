import {
  BarChart3,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export function QualityAndCoachesSection() {
  const contentPillars = [
    {
      title: 'فريق التخصص متعدد المجالات',
      description:
        'يطوّر المحتوى نخبة متكاملة من الخبراء في علم نفس الطفل، المناهج والتربية، علم الاجتماع، والعلوم الشرعية والصحية.',
      icon: GraduationCap,
    },
    {
      title: 'الملاءمة الثقافية الأصيلة',
      description:
        'محتوى صُمم من الصفر ليلائم الهوية والواقع والقيم الثقافية والاجتماعية للعالم العربي دون استيراد غير منضبط.',
      icon: ShieldCheck,
    },
    {
      title: 'التدرج والعمق العمري',
      description:
        'مستويات مدرجة بدقة تتناسب مع كل مرحلة نمائية، تتطور تدريجياً في المفاهيم والتعقيد كلما نما الطفل ونضج.',
      icon: BarChart3,
    },
    {
      title: 'تنوع الوسائل والأساليب',
      description:
        'مزيج حي من القصص الهادفة، دراسات الحالة، التحديات العملية، ولعب الأدوار لضمان تفاعل حقيقي وممتع.',
      icon: BookOpen,
    },
  ];

  const monitoringItems = [
    {
      title: 'تقارير دورية لأولياء الأمور',
      description:
        'تقارير متابعة دورية وشفافة توضح إنجازات الطفل، المحاور التي أتقنها، التحديات التي واجهته، وتوصيات للمتابعة والتطبيق في المنزل.',
      tag: 'شراكة بيت ومنصة',
    },
    {
      title: 'ملاحظة المدرب بعد كل جلسة',
      description:
        'تسجيل مهني فوري لملاحظات المدرب وسلوك الطفل وتفاعله بعد نهاية كل جلسة أسبوعية، لبناء تراكم تاريخي دقيق.',
      tag: 'متابعة لحظية',
    },
    {
      title: 'جلسات تقييم دورية للطفل',
      description:
        'محطات تقييمية خفيفة غير ضاغطة وممتعة كل بضعة أسابيع لقياس التطبيق العملي للمهارات لا مجرد الحفظ النظري.',
      tag: 'قياس الأثر الواقعي',
    },
    {
      title: 'دائرة التغذية الراجعة المستمرة',
      description:
        'استقبال الملاحظات والأفكار من الأطفال وأولياء الأمور والمدربين بانتظام للتطوير المستمر للمحتوى والمنصة.',
      tag: 'تحسين مستمر',
    },
  ];

  const coachCriteria = [
    {
      title: 'معايير الاختيار الصارمة',
      points: [
        'مؤهلات أكاديمية وتخصصية في التربية أو علم النفس أو الإرشاد الأسري',
        'خبرة عملية موثقة ومباشرة في التعامل مع الأطفال والمراهقين',
        'سمات شخصية استثنائية: الصبر، الإنصات الدافئ، والقدرة على الإلهام والتحفيز',
      ],
    },
    {
      title: 'برنامج الإعداد والتدريب المتخصص',
      points: [
        'برنامج تدريبي مكثف وإلزامي على منهجية «رائد» التفصيلية ومحاورها الخمسة',
        'تدريب عملي على بروتوكولات الأمان الرقمي وحماية الطفل',
        'إتقان أدوات المنصة (لوحة التقارير، غرفة الفيديو التفاعلية، وتوجيه التحديات)',
      ],
    },
    {
      title: 'الإشراف التربوي والدعم الدائم',
      points: [
        'إشراف ومراجعة عشوائية لجلسات التدريب لضمان أعلى معايير الجودة والالتزام',
        'جلسات دورية لمناقشة الحالات الصعبة وتبادل الخبرات بين فريق المدربين',
        'بروتوكول تصعيد فوري ومباشر لأي إشارات مقلقة أو قضايا تمس سلامة الطفل',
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
            <span>البنود السادس والسابع والثامن</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            جودة المحتوى والمتابعة ومعايير المدربين
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            المنهجية القوية تحتاج إلى محتوى أصيل ومدربين مؤهلين ونظام متابعة شفاف، لضمان أعلى معايير
            الأمان التربوي والتأثير المستدام.
          </p>
        </div>

        {/* 1. Content Development Standards */}
        <div className="mt-14">
          <h3 className="text-lg sm:text-xl font-bold text-[#0f3d2e] mb-6 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#e8892b]" />
            <span>معايير تطوير المحتوى التعليمي والتربوي</span>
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
              حجر الزاوية في رائد
            </span>
            <h3 className="text-xl sm:text-3xl font-extrabold mt-1">
              منهجية اختيار وتدريب واعتماد المدربين
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-white/80 leading-relaxed">
              المدرب في «رائد» ليس مجرد ملقن، بل هو قدوة وموجه وداعم يبني جسور الثقة مع الطفل. لذلك
              نطبق معايير انتقاء صارمة لا تقبل التنازل:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {coachCriteria.map((col, idx) => (
              <div
                key={col.title}
                className="rounded-2xl bg-white/10 p-5 backdrop-blur-xs flex flex-col justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-[#e8892b] mb-1">المرحلة ٠{idx + 1}</div>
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
            <span>نظام المتابعة والتقييم المستمر والشراكة مع الأسرة</span>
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
