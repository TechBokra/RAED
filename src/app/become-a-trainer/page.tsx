import {
  Calendar,
  FileCheck,
  GraduationCap,
  Heart,
  Lock,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Metadata } from 'next';

import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { getSupportEmail } from '@/lib/support';

export const metadata: Metadata = {
  title: 'انضم كمدرب | رائد',
  description:
    'معايير ومراحل انضمام المدربين التربويين المعتمدين في رائد: التدريب المهاري، حماية الطفل، والاعتماد التخصصي.',
};

export default function BecomeATrainerPage() {
  const supportEmail = getSupportEmail();

  const criteriaList = [
    {
      icon: GraduationCap,
      title: 'المؤهل التربوي أو النفسي المتخصص',
      description:
        'مؤهل علمي موثق في مجالات التربية، علم نفس الطفل، الإرشاد الأسري، أو العلوم السلوكية والشرعية ذات الصلة.',
    },
    {
      icon: Users,
      title: 'الخبرة العملية المباشرة',
      description:
        'خبرة عملية حقيقية في التعامل الإيجابي مع فئات الأطفال والمراهقين وفهم احتياجاتهم النمائية والنفسية.',
    },
    {
      icon: Heart,
      title: 'السمات الشخصية والإنسانية',
      description:
        'الصبر العالي، الإنصات الدافئ الخالي من الأحكام المسبقة، والقدرة على بناء جسور الثقة والإلهام مع الطفل.',
    },
    {
      icon: ShieldCheck,
      title: 'الالتزام الصارم بسلامة وحماية الطفل',
      description:
        'استيعاب بروتوكولات الأمان الرقمي وسياسات حماية القاصرين وأخلاقيات المهنة المعتمدة في رائد.',
    },
  ];

  const stages = [
    {
      num: '٠١',
      title: 'تقديم الطلب وفحص السيرة الذاتية',
      description:
        'مراجعة المؤهلات العلمية، شهادات الخبرة، وسجل التعامل مع الفئات العمرية المستهدفة.',
      status: 'فحص أولي دقيق',
    },
    {
      num: '٠٢',
      title: 'المقابلة الشخصية وتقييم الكفاءة',
      description:
        'حوار معمق لقياس الاتزان الانفعالي، مهارات التواصل، والقدرة على احتواء المواقف الصعبة.',
      status: 'مقابلة مهنية فردية',
    },
    {
      num: '٠٣',
      title: 'البرنامج التدريبي المكثف',
      description:
        'دورة تدريبية متخصصة وإلزامية على منهجية رائد، الركائز الخمس، وأدوات المنصة الرقمية.',
      status: 'تأهيل منهجي متخصص',
    },
    {
      num: '٠٤',
      title: 'الجلسة التجريبية والاعتماد',
      description:
        'أداء جلسة محاكاة حية بحضور مشرف تربوي للتحقق من الممارسة العملية ومنح رخصة الاعتماد.',
      status: 'اعتماد رسمي',
    },
    {
      num: '٠٥',
      title: 'الانطلاق وتحديد التفرغ الأسبوعي',
      description:
        'تحديد جدول المواعيد الأسبوعية واستقبال الطلاب مع إشراف تربوي ومتابعة جودة مستمرة.',
      status: 'مباشرة التدريب',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-raed-cream text-raed-green">
      <Navbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden pt-12 pb-16 sm:pt-20 sm:pb-24 border-b border-raed-green/10 bg-white/60">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              <span>شراكة التربية والأثر</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-raed-green">
              انضم إلى فريق مدربي <span className="text-raed-orange">رائد</span>
            </h1>

            <p className="mt-5 text-base sm:text-lg leading-relaxed text-raed-green/85 max-w-2xl mx-auto">
              المدرب في «رائد» ليس مجرد ملقن؛ بل هو قدوة وموجه وداعم يبني جسور الثقة مع أطفالنا
              ومراهقينا. نبحث عن كفاءات تربوية ونفسية مخلصة تشاركنا رسالة بناء جيل واعٍ وقوي.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <FileCheck className="h-4 w-4 text-raed-orange" />
                <span>برنامج اعتماد تربوي مكثف</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <Calendar className="h-4 w-4 text-raed-green" />
                <span>مرونة في تنظيم ساعاتك الأسبوعية</span>
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 border border-raed-green/10 shadow-xs">
                <ShieldCheck className="h-4 w-4 text-raed-orange" />
                <span>إشراف مهني ودعم مستمر</span>
              </span>
            </div>
          </div>
        </section>

        {/* 4 Golden Criteria */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
                معايير الاختيار والانتقاء
              </h2>
              <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">
                لأننا نتعامل مع أمان وتكوين شخصيات قاصرين، نتبع معايير مهنية دقيقة لا تقبل التنازل.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {criteriaList.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-3xl border border-raed-green/15 bg-white p-6 shadow-xs flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-raed-green text-white mb-5">
                        <Icon className="h-6 w-6 text-raed-orange" />
                      </div>

                      <h3 className="text-base font-bold text-raed-green mb-2">{item.title}</h3>
                      <p className="text-xs text-raed-green/75 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5 Stages to Accreditation */}
        <section className="py-16 sm:py-24 bg-white/70 border-y border-raed-green/10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
                مراحل الانضمام والاعتماد خطوة بخطوة
              </h2>
              <p className="mt-3 text-sm text-raed-green/75 leading-relaxed">
                مسار تأهيلي واضح يضمن جاهزية المدرب الكاملة قبل بدء أي جلسة حية مع الطفل.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {stages.map((stg) => (
                <div
                  key={stg.num}
                  className="rounded-2xl border border-raed-green/10 bg-white p-5 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-2xl font-black text-raed-orange">{stg.num}</span>
                      <span className="rounded-md bg-raed-cream px-2 py-0.5 text-[10px] font-bold text-raed-green border border-raed-green/10">
                        {stg.status}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-raed-green mb-2">{stg.title}</h3>
                    <p className="text-xs text-raed-green/75 leading-relaxed">{stg.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Application Action Section (Disabled with honest reason) */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border-2 border-raed-green/20 bg-white p-8 sm:p-12 shadow-md text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-raed-green/10 text-raed-green mb-5">
                <Lock className="h-7 w-7 text-raed-orange" />
              </div>

              <h2 className="text-2xl sm:text-3xl font-extrabold text-raed-green">
                طلب الانضمام كمدرب في رائد
              </h2>

              <p className="mt-3 text-sm sm:text-base leading-relaxed text-raed-green/85 max-w-xl mx-auto">
                نعمل حالياً على استكمال تدريب واعتماد الدفعة الأولى من المدربين المتخصصين لمرحلة
                الإطلاق التجريبي. سيتم فتح باب استقبال طلبات الانضمام للدفعة القادمة إلكترونياً
                قريباً.
              </p>

              {/* Disabled Application Button */}
              <div className="mt-8">
                <div className="inline-block">
                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="inline-flex items-center gap-2 rounded-2xl bg-raed-green/50 px-8 py-4 text-sm sm:text-base font-bold text-white shadow-xs cursor-not-allowed opacity-75"
                  >
                    <Lock className="h-4 w-4 text-raed-orange" />
                    <span>باب التقديم مغلق حالياً — يُفتح قريباً</span>
                  </button>
                  <p className="mt-3 text-xs text-raed-green/70">
                    وفق مبادئ الصدق والشفافية: الزر معطّل لحين جاهزية بوابة استقبال وتدقيق الطلبات.
                  </p>
                </div>
              </div>

              {/* Inquiries */}
              <div className="mt-10 pt-8 border-t border-raed-green/10">
                <h4 className="text-sm font-bold text-raed-green mb-2">
                  هل لديك استفسار مهني أو رغبة في معرفة موعد فتح باب التقديم؟
                </h4>
                {supportEmail ? (
                  <p className="text-xs text-raed-green/80">
                    يمكنك مراسلتنا عبر البريد المعتمد:{' '}
                    <a
                      className="underline font-bold text-raed-orange"
                      href={`mailto:${supportEmail}`}
                    >
                      {supportEmail}
                    </a>
                  </p>
                ) : (
                  <p className="text-xs text-raed-green/70">
                    سيُعلن عن موعد الدفعة التدريبية القادمة وقنوات التواصل فور فتح باب التقديم.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer supportEmail={supportEmail} />
    </div>
  );
}
