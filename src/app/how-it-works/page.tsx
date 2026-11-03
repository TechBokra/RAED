import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  HelpCircle,
  Lock,
  ShieldCheck,
  Sparkles,
  Trophy,
  Video,
} from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import { DualInteractionSection } from '@/components/DualInteractionSection';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = {
  title: 'كيف تعمل الجلسات | رائد',
  description:
    'شرح رحلة الطفل في رائد: جلسة فردية أسبوعية 40 دقيقة مع مدرب معتمد، تحدٍّ يومي قصير داخل المنصة بالتلعيب، وتقارير أسبوعية لولي الأمر.',
};

export default function HowItWorksPage() {
  const supportEmail = getSupportEmail();

  const journeySteps = [
    {
      num: '٠١',
      title: 'التقييم والاستكشاف المبدئي',
      subtitle: 'نقطة الانطلاق الشاملة',
      description:
        'نبدأ برؤية متكاملة عبر ٣ زوايا متوازنة: استبيان ولي الأمر لرصد السلوك والبيئة المنزلية، ونشاط استكشافي تفاعلي للطفل، والملاحظة الأولية للمدرب في الجلسة الأولى.',
      tag: 'تقييم ثلاثي متوازن',
    },
    {
      num: '٠٢',
      title: 'تصميم المسار الفردي المخصص',
      subtitle: 'خطة تناسب طبيعة كل طفل',
      description:
        'بناءً على نتائج التقييم، يُصمم مسار تدريبي مخصص يركز على أولويات التطوير في المحاور الخمسة، مع استثمار نقاط قوة الطفل وذكاءاته لمنحه شعوراً دائماً بالإنجاز.',
      tag: 'تخصيص كامل بلا قوالب جاهزة',
    },
    {
      num: '٠٣',
      title: 'انطلاق الجلسات والتفاعل المزدوج',
      subtitle: 'جلسة أسبوعية + تطبيق يومي',
      description:
        'جلسة فيديو فردية خاصة (٤٠ دقيقة) أسبوعياً مع المدرب المعتمد لممارسة المهارات ولعب الأدوار، يتبعها تحدٍّ يومي قصير داخل المنصة مع تنبيه بالبريد لولي الأمر، يرسخ ما تعلمه في حياته الواقعية.',
      tag: 'تفاعل بشري وممارسة يومية مستمرة',
    },
    {
      num: '٠٤',
      title: 'المتابعة والتقارير والشراكة الأسرية',
      subtitle: 'شفافية وتطوير مستمر',
      description:
        'يتلقى ولي الأمر تقريراً أسبوعياً يوضح مشاركة الطفل والمهارات المكتسبة وتوصيات للتطبيق المنزلي، مع تقييمات دورية خفيفة لضبط مسار الخطة وتكييفها.',
      tag: 'شراكة مستدامة مع البيت',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-raed-cream text-raed-green">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-raed-green/10 bg-white/60">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              <span>رحلة التعلم والتنمية</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-raed-green">
              كيف تعمل الجلسات في <span className="text-raed-orange">رائد</span>؟
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-raed-green/85 max-w-2xl mx-auto">
              منظومة تربوية متكاملة تجمع بين{' '}
              <strong className="text-raed-green">التوجيه البشري المباشر</strong> في الجلسة
              الأسبوعية الفردية، و
              <strong className="text-raed-green">الممارسة اليومية المستمرة</strong> عبر التحدي
              اليومي داخل المنصة، و<strong className="text-raed-green">الشراكة الشفافة</strong> مع
              ولي الأمر.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <Clock className="h-4 w-4 text-raed-orange" />
                <span>٤٠ دقيقة أسبوعياً</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <Video className="h-4 w-4 text-raed-green" />
                <span>جلسة فردية ١:١ خاصة</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <Sparkles className="h-4 w-4 text-raed-orange" />
                <span>تحدٍّ يومي قصير بالتلعيب</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <FileText className="h-4 w-4 text-raed-green" />
                <span>تقارير متابعة أسبوعية للأسرة</span>
              </span>
            </div>
          </div>
        </section>

        {/* 3 Core Pillars of the Week */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
                الأركان الثلاثة للتجربة الأسبوعية
              </h2>
              <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">
                لا نكتفي بلقاء عابر؛ بل نبني منظومة متكاملة تضمن ترسيخ المهارة وتطبيقها في الحياة
                اليومية للطفل.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {/* Pillar 1: Session */}
              <div className="rounded-3xl border border-raed-green/15 bg-white p-7 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-green text-white">
                      <Video className="h-6 w-6 text-raed-orange" />
                    </div>
                    <span className="rounded-full bg-raed-green/10 px-3 py-1 text-xs font-bold text-raed-green">
                      الركن الأول
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-raed-green mb-3">
                    الجلسة الفردية الحية (٤٠ دقيقة)
                  </h3>
                  <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                    لقاء فيديو فردي خاص وآمن بين الطفل ومدربه التربوي المعتمد كل أسبوع.
                  </p>

                  <ul className="space-y-2.5 text-xs text-raed-green/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>حوار تفاعلي ولعب أدوار (Role Playing) لممارسة المواقف الحقيقية.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>تقديم الدعم العاطفي والشخصي وبناء ثقة الطفل بنفسه.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>غرفة فيديو خاصة ومحمية بتذكرة دخول صالحة للجلسة فقط.</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Pillar 2: Daily Challenge */}
              <div className="rounded-3xl border border-raed-orange/30 bg-white p-7 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-orange text-white">
                      <Trophy className="h-6 w-6" />
                    </div>
                    <span className="rounded-full bg-raed-orange/15 px-3 py-1 text-xs font-bold text-raed-orange">
                      الركن الثاني
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-raed-green mb-3">
                    التحدي اليومي داخل المنصة بالتلعيب
                  </h3>
                  <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                    تحديات يومية قصيرة تظهر للطفل داخل المنصة وتنبيه بالبريد لولي الأمر، لربط
                    التدريب بواقعه وتطبيق ما تعلمه.
                  </p>

                  <ul className="space-y-2.5 text-xs text-raed-green/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                      <span>
                        تطبيق عملي لتحدٍّ يومي قصير يعزز المفهوم الذي تدرب عليه في جلسة الأسبوع.
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                      <span>نقاط وشارات تشجيعية عند إتمام التحدي لتحفيز الاستمرارية.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-green shrink-0 mt-0.5" />
                      <span>مواقف وسيناريوهات «ماذا تفعل لو...؟» لقياس الاستيعاب والتفكير.</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Pillar 3: Weekly Report */}
              <div className="rounded-3xl border border-raed-green/15 bg-white p-7 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-green text-white">
                      <FileText className="h-6 w-6 text-raed-orange" />
                    </div>
                    <span className="rounded-full bg-raed-green/10 px-3 py-1 text-xs font-bold text-raed-green">
                      الركن الثالث
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-raed-green mb-3">
                    تقرير المتابعة الأسبوعي لولي الأمر
                  </h3>
                  <p className="text-xs sm:text-sm text-raed-green/80 leading-relaxed mb-5">
                    شراكة شفافة ومستمرة مع الأسرة لمتابعة الأثر والبناء عليه في المنزل.
                  </p>

                  <ul className="space-y-2.5 text-xs text-raed-green/85">
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>رصد موضوع الجلسة ومدى تفاعل ومشاركة الطفل.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>ملاحظات مهنية من المدرب تسجل عقب كل جلسة مباشرة.</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-raed-orange shrink-0 mt-0.5" />
                      <span>توصيات عملية ومحددة لتشجيع الطفل في البيت والمدرسة.</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4 Steps Roadmap */}
        <section className="py-16 sm:py-24 bg-white/70 border-y border-raed-green/10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
                خطوات الرحلة من البداية إلى التخرج
              </h2>
              <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">
                مراحل واضحة ومنظمة تضمن راحة الأسرة واستفادة الطفل القصوى منذ اليوم الأول.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {journeySteps.map((step) => (
                <div
                  key={step.num}
                  className="rounded-3xl border border-raed-green/10 bg-white p-6 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-2xl font-black text-raed-orange">{step.num}</span>
                      <span className="rounded-full bg-raed-cream px-2.5 py-0.5 text-[11px] font-bold text-raed-green border border-raed-green/10">
                        {step.subtitle}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-raed-green mb-2">{step.title}</h3>
                    <p className="text-xs text-raed-green/75 leading-relaxed">{step.description}</p>
                  </div>

                  <div className="mt-6 pt-3 border-t border-raed-green/10">
                    <span className="text-[11px] font-semibold text-raed-orange">{step.tag}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Child Safety & Privacy Guarantees */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-linear-to-br from-raed-green to-raed-green-dark p-8 sm:p-12 text-white shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-raed-orange">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase text-raed-orange tracking-wider">
                    معايير الأمان
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold">
                    حماية الطفل وخصوصيته التزام مطلق في رائد
                  </h3>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-3xl mb-8">
                لأننا نتعامل مع بيانات قاصرين، وضعنا قواعد صارمة تضمن سلامة أطفالنا في كل تفاعل
                ورابط وجلسة:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                  <Lock className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">غرف فيديو خاصة</h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      روابط الغرف تصدر بتذكرة دخول خاصة باسم الطفل وتوقيت محدد، ولا توجد روابط عامة
                      تتداول.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                  <CheckCircle2 className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">التسجيل معطّل افتراضياً</h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      لا يتم تسجيل الجلسات إلا بموافقة صريحة ومكتوبة من ولي الأمر، بمدة احتفاظ محددة
                      ومعلنة للرقابة التربوية فقط.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                  <Compass className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">حدود الخدمة التربوية</h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      تدريب مهاري وتنمية شخصية للأطفال؛ لا نقدم علاجاً نفسياً أو طبياً، ولا نصدر
                      تشخيصات أو أحكاماً سريرية.
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-xs flex items-start gap-3">
                  <ShieldCheck className="h-5 w-5 text-raed-orange shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">الحد الأدنى من البيانات</h4>
                    <p className="text-xs text-white/80 leading-relaxed">
                      نجمع فقط تاريخ الميلاد لتحديد الفئة العمرية؛ لا نطلب هاتف الطفل ولا عنوانه ولا
                      مدرسته، ولا نضع صوراً للأطفال.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <DualInteractionSection />

        {/* CTA Next Steps */}
        <section className="pb-16 sm:pb-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <div className="rounded-3xl border border-raed-green/15 bg-white p-8 sm:p-12 shadow-xs">
              <h3 className="text-xl sm:text-2xl font-bold text-raed-green">
                هل لديك استفسار محدد حول الجلسات أو المواعيد؟
              </h3>
              <p className="mt-3 text-xs sm:text-sm text-raed-green/75 max-w-xl mx-auto leading-relaxed">
                راجع صفحة الأسئلة الشائعة للتعرف على سياسات المواعيد، أو تواصل مع فريق رائد مباشرة.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-4">
                <Link
                  href="/faq"
                  className="inline-flex items-center gap-2 rounded-xl bg-raed-green px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-raed-green-light transition-all"
                >
                  <HelpCircle className="h-4 w-4 text-raed-orange" />
                  <span>تصفح الأسئلة الشائعة</span>
                </Link>

                <Link
                  href="/pillars"
                  className="inline-flex items-center gap-2 rounded-xl border border-raed-green/20 bg-raed-cream px-5 py-3 text-xs sm:text-sm font-bold text-raed-green hover:bg-raed-green/5 transition-all"
                >
                  <ArrowLeft className="h-4 w-4 text-raed-orange" />
                  <span>المحاور الخمسة للتنمية</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer supportEmail={supportEmail} />
    </div>
  );
}
