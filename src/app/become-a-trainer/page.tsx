import {
  Calendar,
  FileCheck,
  GraduationCap,
  Heart,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import type { Metadata } from 'next';

import { submitJoinRequestAction } from '@/actions/join-requests';
import { Footer } from '@/components/Footer';
import { JoinRequestForm } from '@/components/forms/JoinRequestForm';
import { Navbar } from '@/components/Navbar';
import { isFeatureEnabled } from '@/data/feature-flags';
import { getPlatformSettings } from '@/data/platform-settings';
import { FEATURE_CLOSED_MESSAGES } from '@/lib/settings/features';
import { formatInternational } from '@/lib/settings/platform';
import { getSupportEmail } from '@/lib/support';
import { buildWhatsAppLink } from '@/lib/whatsapp';

export const metadata: Metadata = {
  title: 'انضم كمدرب | رائد',
  description:
    'معايير ومراحل انضمام المدربين التربويين المعتمدين في رائد: التدريب المهاري، حماية الطفل، والاعتماد التخصصي.',
};

export const dynamic = 'force-dynamic';

export default async function BecomeATrainerPage() {
  const supportEmail = getSupportEmail();
  const settings = await getPlatformSettings();
  const applicationsOpen = await isFeatureEnabled('trainers.applications_open');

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
            <div className="inline-flex items-center gap-1.5 rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange-deep mb-4">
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

        {/* طلب الانضمام: نموذج التقديم الإلكتروني. الإرسال لا ينشئ حسابًا؛ الإدارة تراجع وتقبل. */}
        <section id="apply" className="scroll-mt-20 py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border-2 border-raed-green/20 bg-white p-6 shadow-md sm:p-10">
              <h2 className="text-center text-2xl font-extrabold text-raed-green sm:text-3xl">
                طلب الانضمام كمدرب في رائد
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-center text-sm leading-relaxed text-raed-green/85 sm:text-base">
                املأ النموذج بدقة. تراجع الإدارة طلبك، وإن قُبل أنشأنا لك حسابًا وأرسلنا بيانات
                الدخول على واتساب لتبدأ مرحلة التدريب والاعتماد.
              </p>
              <div className="mt-8">
                {applicationsOpen ? (
                  <JoinRequestForm action={submitJoinRequestAction} />
                ) : (
                  <p role="status" className="rounded-xl bg-white px-4 py-6 text-raed-green/80">
                    {FEATURE_CLOSED_MESSAGES['trainers.applications_open']}
                  </p>
                )}
              </div>

              <div className="mt-10 border-t border-raed-green/10 pt-6 text-center">
                <h3 className="mb-2 text-sm font-bold text-raed-green">
                  لديك استفسار قبل التقديم؟
                </h3>
                {settings.whatsapp || supportEmail ? (
                  <ul className="space-y-1 text-sm">
                    {settings.whatsapp ? (
                      <li>
                        واتساب:{' '}
                        <a
                          className="inline-block py-1 font-bold text-raed-orange underline"
                          dir="ltr"
                          target="_blank"
                          rel="noopener noreferrer"
                          href={buildWhatsAppLink(
                            settings.whatsapp,
                            'السلام عليكم، لدي استفسار بخصوص الانضمام مدربًا في رائد',
                          )}
                        >
                          {formatInternational(settings.whatsapp)}
                        </a>
                      </li>
                    ) : null}
                    {supportEmail ? (
                      <li>
                        البريد:{' '}
                        <a
                          className="break-all font-bold text-raed-orange underline"
                          href={`mailto:${supportEmail}`}
                        >
                          {supportEmail}
                        </a>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="text-xs text-raed-green/70">
                    ستُعلن قنوات التواصل فور الإطلاق الرسمي.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer supportEmail={supportEmail} whatsapp={settings.whatsapp} />
    </div>
  );
}
