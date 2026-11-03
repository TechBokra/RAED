import { ArrowLeft, Award, Compass, Sparkles, Target, Users } from 'lucide-react';
import Link from 'next/link';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24">
      {/* Decorative subtle background accents */}
      <div className="absolute top-1/4 right-5 -z-10 h-72 w-72 rounded-full bg-[#e8892b]/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 left-5 -z-10 h-80 w-80 rounded-full bg-[#0f3d2e]/10 blur-3xl pointer-events-none" />

      <div className="mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-[#0f3d2e]/15 bg-white px-4 py-1.5 shadow-xs">
          <Sparkles className="h-4 w-4 text-[#e8892b]" />
          <span className="text-xs sm:text-sm font-semibold text-[#0f3d2e]">
            منهجية رائد للتدريب والتنمية المتكاملة
          </span>
        </div>

        {/* Main Headline */}
        <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-[#0f3d2e] sm:text-5xl lg:text-6xl">
          بناء جيل <span className="text-[#e8892b]">واعٍ، قوي، ومُلهم</span>
        </h1>

        {/* Lead Manifesto Paragraph */}
        <p className="mx-auto mt-6 max-w-3xl text-base sm:text-lg leading-relaxed text-[#0f3d2e]/85">
          «رائد» ليست مجرد منصة تدريب رقمية، بل هي{' '}
          <span className="font-semibold text-[#0f3d2e]">منظومة تربوية متكاملة</span> مبنية على
          منهجية مدروسة تهدف إلى التنمية الشاملة والمتوازنة للأطفال والمراهقين في العالم العربي.
        </p>

        <p className="mx-auto mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-[#0f3d2e]/70">
          نؤمن بأن بناء شخصية قوية وواعية يتطلب رعاية كل جوانب النمو الإنساني، وتقديم تجربة تعليمية
          مخصصة ومحفزة تدمج بين التوجيه البشري الدافئ والتقنيات التفاعلية الحديثة.
        </p>

        {/* CTAs */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/signup"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-raed-orange px-7 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-raed-orange-hover hover:shadow-lg hover:-translate-y-0.5"
          >
            <span>ابدأ الآن</span>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <a
            href="#pillars"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0f3d2e] px-6 py-3.5 text-sm font-bold text-white shadow-md transition-all hover:bg-[#195e47] hover:shadow-lg hover:-translate-y-0.5"
          >
            <Compass className="h-4 w-4 text-[#e8892b]" />
            <span>استكشف المحاور الخمسة للتنمية</span>
          </a>
          <a
            href="#assessment"
            className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#0f3d2e]/20 bg-white px-6 py-3.5 text-sm font-bold text-[#0f3d2e] transition-all hover:bg-[#0f3d2e]/5 hover:border-[#0f3d2e]/40"
          >
            <Target className="h-4 w-4 text-[#e8892b]" />
            <span>رحلة التقييم المبدئي</span>
          </a>
        </div>

        {/* Highlights Banner */}
        <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#0f3d2e]/10 pt-10 text-right">
          <div className="rounded-2xl border border-[#0f3d2e]/10 bg-white/70 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f3d2e]/10 text-[#0f3d2e]">
                <Target className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0f3d2e]">٥ محاور تكاملية</h2>
                <p className="text-xs text-[#0f3d2e]/70">تنمية متوازنة تشمل كافة جوانب الشخصية</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#0f3d2e]/10 bg-white/70 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e8892b]/15 text-[#e8892b]">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0f3d2e]">تفاعل مزدوج فريد</h2>
                <p className="text-xs text-[#0f3d2e]/70">
                  جلسة أسبوعية مع مدرب + تحديات يومية داخل المنصة
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#0f3d2e]/10 bg-white/70 p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0f3d2e]/10 text-[#0f3d2e]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0f3d2e]">مسار مخصص ومرن</h2>
                <p className="text-xs text-[#0f3d2e]/70">تصميم فردي يستثمر نقاط القوة والذكاءات</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
