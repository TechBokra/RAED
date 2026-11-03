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

export function FoundationsSection() {
  const coreValues = [
    {
      title: 'الشمولية',
      description: 'التنمية المتوازنة في المحاور الخمسة لضمان نمو متكامل غير مجتزأ.',
      icon: Layers,
      color: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    },
    {
      title: 'التخصيص',
      description: 'مراعاة الفروق الفردية وتقديم مسار تعليمي يلبي احتياجات وطبيعة كل طفل.',
      icon: SlidersHorizontal,
      color: 'bg-amber-50 text-amber-800 border-amber-200',
    },
    {
      title: 'التفاعل والتحفيز',
      description: 'التعلم بالممارسة والتجربة واللعب لخلق تجربة ممتعة ومستدامة تبني العادة.',
      icon: Gamepad2,
      color: 'bg-orange-50 text-orange-800 border-orange-200',
    },
    {
      title: 'الأصالة والجودة',
      description: 'محتوى عربي غني يتناسب مع هويتنا وقيمنا الثقافية، بمعايير تربوية رفيعة.',
      icon: ShieldCheck,
      color: 'bg-teal-50 text-teal-800 border-teal-200',
    },
    {
      title: 'المتابعة والشفافية',
      description: 'بناء شراكة قوية مع ولي الأمر من خلال التقارير الدورية والملاحظات المستمرة.',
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
            <span>رؤيتنا وقيمنا</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            الأسس والمرتكزات
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            تُبنى منهجية «رائد» على مجموعة من القيم والرؤى الراسخة التي توجه كل خطوة في عملية
            التنمية، وتضمن تجربة أصيلة ومؤثرة.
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
                  الرؤية المستقبلية
                </span>
                <h3 className="text-xl sm:text-2xl font-bold">رؤيتنا</h3>
              </div>
            </div>
            <p className="mt-5 text-sm sm:text-base leading-relaxed text-white/90">
              تمكين جيل من القادة الواعين القادرين على التكيف والابتكار والنجاح في الحياة، من خلال
              التنمية الشاملة التي ترتكز على القيم والأصالة.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">جيل قيادي واعٍ</span>
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">
                المرونة والابتكار
              </span>
              <span className="rounded-lg bg-white/10 px-3 py-1 font-medium">الأصالة والقيم</span>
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
                  غاية العمل
                </span>
                <h3 className="text-xl sm:text-2xl font-bold">رسالتنا</h3>
              </div>
            </div>
            <p className="mt-5 text-sm sm:text-base leading-relaxed text-[#0f3d2e]/90">
              تقديم برامج تدريب رقمية فردية ومتكاملة للأطفال والمراهقين، تدمج بين التوجيه البشري
              والتقنيات الحديثة، لتعزيز مهاراتهم الحياتية والاجتماعية والنفسية والدينية والصحية.
            </p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                تدريب فردي مخصص
              </span>
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                دمج التوجيه البشري والتقنية
              </span>
              <span className="rounded-lg bg-[#0f3d2e]/10 px-3 py-1 font-medium text-[#0f3d2e]">
                تطوير المهارات الحياتية
              </span>
            </div>
          </div>
        </div>

        {/* Core Values */}
        <div className="mt-14">
          <div className="text-center mb-8">
            <h3 className="text-xl sm:text-2xl font-bold text-[#0f3d2e]">القيم الجوهرية الحاكمة</h3>
            <p className="text-xs sm:text-sm text-[#0f3d2e]/70 mt-1">
              المبادئ الخمسة التي تحكم كل تفاعل وجلسة وتحدٍّ داخل رائد
            </p>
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
