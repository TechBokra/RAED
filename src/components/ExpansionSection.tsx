import { ArrowUpRight, Building2, Globe, Handshake, Sparkles, Tent } from 'lucide-react';

export function ExpansionSection() {
  const expansionPillars = [
    {
      title: 'تطبيقات متعددة ومرنة',
      tag: 'برامج متنوعة',
      icon: Tent,
      description:
        'إمكانية تكييف المنهجية لتصميم برامج متخصصة مثل: المعسكرات الصيفية التفاعلية، ورش العمل المكثفة في مهارات القيادة وإدارة المشاعر، وبرامج الدعم التربوي الموجهة.',
      features: [
        'معسكرات مهارية صيفية وشتوية',
        'ورش عمل مكثفة لمهارات مركزة',
        'برامج دعم واحتواء مخصصة',
      ],
    },
    {
      title: 'التوسع الجغرافي العربي',
      tag: 'وصول رقمي عابر للحدود',
      icon: Globe,
      description:
        'البنية الرقمية للمنصة تتيح نقل التجربة وجودتها الصارمة إلى مختلف العواصم والمدن العربية دون التنازل عن معايير الجودة والإشراف المباشر.',
      features: [
        'منصة رقمية موحدة بمعايير عالمية',
        'مراعاة الفروق واللهجات والخصوصيات الثقافية',
        'شبكة مدربين عرب معتمدين ومؤهلين',
      ],
    },
    {
      title: 'الشراكات المؤسسية (B2B)',
      tag: 'مدارس ومؤسسات وأندية',
      icon: Building2,
      description:
        'تطبيق وتكييف المنهجية لخدمة المدارس الأهلية، المراكز التعليمية والأندية الرياضية والاجتماعية لتقديم حلول تدريب وتنمية شخصية متكاملة لطلابهم.',
      features: [
        'برامج مخصصة للمدارس والمجمعات التعليمية',
        'تقارير تحليلية مجمعة لإدارات المؤسسات',
        'ورش تدريبية للمعلمين وأولياء الأمور',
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
            <span>نظرة مستقبلية</span>
          </div>
          <h2 className="mt-3 text-2xl sm:text-4xl font-extrabold text-[#0f3d2e]">
            قابلية التوسع وإعادة الاستخدام
          </h2>
          <p className="mt-4 text-sm sm:text-base text-[#0f3d2e]/75 leading-relaxed">
            صُممت منهجية «رائد» لتكون نموذجاً مرناً وقابلاً للتوسع المستدام، مما يفتح آفاقاً رحبة
            لخدمة أكبر عدد من الأطفال والأسر والمؤسسات في العالم العربي.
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
              <span>هل تمثل مدرسة أو مركزاً تعليمياً أو نادياً؟</span>
            </h3>
            <p className="text-xs sm:text-sm text-white/80 max-w-xl">
              نوفر برامج شراكة مؤسسية مرنة تتكامل مع بيئتكم التعليمية وتقدم تدريباً مهارياً وتربوياً
              متوازناً لطلابكم.
            </p>
          </div>

          <a
            href="#footer"
            className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-[#e8892b] px-6 py-3 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-[#d3751a] transition-all"
          >
            <span>تواصل للشراكات المؤسسية</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}
