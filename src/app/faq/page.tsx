'use client';

import { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, Mail } from 'lucide-react';
import { getSupportEmail } from '@/lib/support';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';

interface FaqItem {
  id: string;
  category: 'general' | 'sessions' | 'privacy' | 'payment';
  question: string;
  answer: string;
  points?: string[];
}

export function FaqClient() {
  const supportEmail = getSupportEmail();
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [openItems, setOpenItems] = useState<Record<string, boolean>>({
    'q-age': true,
    'q-therapy': true,
  });

  const toggleItem = (id: string) => {
    setOpenItems((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const categories = [
    { id: 'all', label: 'جميع الأسئلة' },
    { id: 'general', label: 'عن المنصة والتدريب' },
    { id: 'sessions', label: 'الجلسات والتأجيل' },
    { id: 'privacy', label: 'الخصوصية وأمان الطفل' },
    { id: 'payment', label: 'الاشتراك وطرق الدفع' },
  ];

  const faqData: FaqItem[] = [
    {
      id: 'q-age',
      category: 'general',
      question: 'ما هي الفئات العمرية التي تستهدفها منصة رائد؟',
      answer:
        'صُممت منهجية رائد لتغطي الفئات العمرية من ٦ إلى ١٨ عاماً عبر مسارات متدرجة تناسب نمو الطفل والمراهق. في مرحلة الإطلاق التجريبي الحالية (MVP)، نركز على فئة الأطفال من ٦ إلى ٩ سنوات في القاهرة الكبرى، في المحورين النفسي والاجتماعي، على أن تُتاح باقي الفئات والمجالات تباعاً.',
    },
    {
      id: 'q-therapy',
      category: 'general',
      question: 'هل جلسات «رائد» تُعتبر علاجاً نفسياً أو استشارة طبية؟',
      answer:
        'كلا، التدريب في رائد هو تدريب مهاري وسلوكي وتربوي يهدف إلى تنمية شخصية الطفل وتعزيز الوعي الذاتي، إدارة المشاعر، بناء الثقة بالنفس، ومهارات التواصل الإيجابي. لا تقدم المنصة أي تشخيصات طبية ولا علاجاً للاضطرابات النفسية السريرية، وفي حال ظهور إشارات تتطلب تدخلاً متخصصاً نوجه الأسرة إلى المراجع الطبية المعتمدة.',
    },
    {
      id: 'q-session-duration',
      category: 'sessions',
      question: 'كم تبلغ مدة الجلسة الأسبوعية، وكيف تُعقد؟',
      answer:
        'تبلغ مدة الجلسة ٤٠ دقيقة أسبوعياً، وتُعقد بشكل فردي ومباشر (١:١) بين الطفل ومدربه التربوي المعتمد عبر غرفة فيديو خاصة مشفرة على المنصة. يعتمد الأسلوب على الحوار التفاعلي الهادئ ومحاكاة المواقف الحقيقية ولعب الأدوار.',
    },
    {
      id: 'q-rescheduling',
      category: 'sessions',
      question: 'ما هي سياسة إعادة جدولة أو تأجيل موعد الجلسة؟',
      answer:
        'تقديراً لظروف الأسرة وحرصاً على وقت والتزام المدربين، تتيح المنصة طلب تأجيل الجلسة بضوابط محددة:',
      points: [
        'يجب تقديم طلب التأجيل عبر المنصة قبل موعد الجلسة بـ ٢٤ ساعة على الأقل.',
        'يُسمح بالتأجيل بحد أقصى مرتين خلال مدة الباقة الواحدة لولي الأمر أو الطالب.',
        'الجلسات التي يُعتذر عنها في وقت أقل من ٢٤ ساعة تُحسب من رصيد الباقة لضمان التزام المدرب المفرغ للجلسة.',
      ],
    },
    {
      id: 'q-privacy',
      category: 'privacy',
      question: 'كيف تضمنون أمان الطفل وخصوصية بياناته؟',
      answer: 'سلامة وأمان الأطفال ركيزة أولى لا مساومة عليها في رائد، ونطبق في ذلك أعلى المعايير:',
      points: [
        'غرف الفيديو خاصة ومشفرة بتذاكر دخول مؤقتة تصدر باسم الشخص، ولا توجد روابط عامة تتداول.',
        'تسجيل الجلسات معطّل افتراضياً تماماً، ولا يتم إلا بموافقة صريحة وكتابية من ولي الأمر لغايات ضبط الجودة والإشراف التربوي، بمدة احتفاظ معلنة.',
        'نكتفي بالحد الأدنى الضروري من البيانات (تاريخ الميلاد لتحديد الفئة العمرية) ولا نطلب عنوان السكن أو اسم المدرسة أو هاتف الطفل الشخصي.',
        'لا ننشر أي صور أو أسماء لأطفال المشتركين.',
      ],
    },
    {
      id: 'q-guardian-view',
      category: 'privacy',
      question: 'ما الذي يراه ولي الأمر من تفاصيل أداء الطفل وجلساته؟',
      answer:
        'يتلقى ولي الأمر تقريراً أسبوعياً منتصف كل أسبوع أو بعد الجلسة، يتضمن حضور الطفل، مدى تفاعله، المهارة التي تدرب عليها، وتوصيات تطبيقية للأسرة في المنزل. في الوقت نفسه، نحترم مساحة التعبير الحر للطفل مع مدربه لبناء علاقة ثقة صحية دون انتهاك خصوصيته النفسية.',
    },
    {
      id: 'q-payment-methods',
      category: 'payment',
      question: 'ما هي طرق الدفع المتاحة للاشتراك في المنصة؟',
      answer:
        'في مرحلة الإطلاق الحالية (MVP)، نعتمد نظام التحويل اليدوي فقط عبر وسائل الدفع المعتمدة محلياً (مثل إنستاباي والمحافظ الإلكترونية كفودافون كاش في مصر). يقوم ولي الأمر بالتحويل إلى رقم المحساب المعلن في المنصة ورفع صورة الإيصال ليتم التحقق منه إدارياً وتفعيل الاشتراك. لا نطلب ولا نخزن أي بيانات لبطاقات ائتمانية على المنصة.',
    },
    {
      id: 'q-plans',
      category: 'payment',
      question: 'ما هي خطط وباقات التدريب المتاحة؟',
      answer:
        'نوفر باقات تدريبية تتضمن مسارات متتابعة (مثل خطة ١٢ جلسة وخطة ٣٦ جلسة)، يُحدد فيها السعر النهائي بشفافية تامة من جدول الباقات المعتمد في المنصة دون أي رسوم إضافية خفية.',
    },
    {
      id: 'q-bot-gamification',
      category: 'general',
      question: 'كيف يعمل البوت الذكي ونظام النقاط والشارات؟',
      answer:
        'يرسل البوت الداعم للطفل تحدياً يومياً سريعاً (٥ دقائق) يتناسب مع موضوع جلسته الأسبوعية، مثل مواقف «ماذا تفعل لو...؟» وتطبيقات عملية في البيت. يُمنح الطفل نقاطاً وشارات تشجيعية عند إتمام التحدي بهدف غرس عادة الاستمرار والالتزام اليومي، دون أي تقييم سلبي أو مقارنة محبطة.',
    },
    {
      id: 'q-support',
      category: 'general',
      question: 'كيف يمكنني التواصل مع فريق رائد للمساعدة؟',
      answer:
        'فريق رائد متاح للرد على أي استفسارات أو استشارات تخص اشتراك طفلك أو الجلسات عبر البريد الرسمي المعتمد للمنصة، وتتم مراجعة الرسائل والرد عليها في أقرب وقت خلال أوقات العمل الرسمية.',
    },
  ];

  const filteredFaqs =
    activeCategory === 'all' ? faqData : faqData.filter((item) => item.category === activeCategory);

  return (
    <div className="min-h-screen flex flex-col bg-raed-cream text-raed-green">
      <Navbar />

      <main className="flex-1">
        {/* Header */}
        <section className="relative overflow-hidden pt-12 pb-14 sm:pt-20 sm:pb-20 border-b border-raed-green/10 bg-white/60">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-raed-orange/15 px-3.5 py-1 text-xs font-bold text-raed-orange mb-4">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>إجابات واضحة وشفافة</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-raed-green">
              الأسئلة <span className="text-raed-orange">الشائعة</span>
            </h1>

            <p className="mt-4 text-base sm:text-lg leading-relaxed text-raed-green/85 max-w-2xl mx-auto">
              جمعنا لكم إجابات وافية وموثوقة عن آلية عمل الجلسات، الفئات العمرية، سياسات التأجيل
              والدفع، والالتزام بأمان وخصوصية الطفل.
            </p>

            {/* Category filter tabs */}
            <div className="mt-8 flex flex-wrap justify-center gap-2 sm:gap-3">
              {categories.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-raed-green text-white shadow-xs'
                        : 'bg-white text-raed-green border border-raed-green/10 hover:bg-raed-green/5'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ Accordion List */}
        <section className="py-14 sm:py-20">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-4">
            {filteredFaqs.map((faq) => {
              const isOpen = openItems[faq.id] ?? false;
              return (
                <div
                  key={faq.id}
                  className="rounded-2xl border border-raed-green/15 bg-white shadow-xs overflow-hidden transition-all"
                >
                  <button
                    type="button"
                    onClick={() => toggleItem(faq.id)}
                    className="w-full flex items-center justify-between gap-4 p-5 sm:p-6 text-right font-bold text-base sm:text-lg text-raed-green hover:bg-raed-cream/50 transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="leading-relaxed">{faq.question}</span>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raed-green/5 text-raed-green">
                      {isOpen ? (
                        <ChevronUp className="h-5 w-5 text-raed-orange" />
                      ) : (
                        <ChevronDown className="h-5 w-5 text-raed-green" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-6 sm:px-6 text-xs sm:text-sm text-raed-green/85 leading-relaxed border-t border-raed-green/10 pt-4 bg-raed-cream/30">
                      <p>{faq.answer}</p>

                      {faq.points && faq.points.length > 0 && (
                        <ul className="mt-3 space-y-2 pr-2">
                          {faq.points.map((pt, idx) => (
                            <li key={idx} className="flex items-start gap-2.5 text-raed-green/90">
                              <span className="mt-1 h-1.5 w-1.5 rounded-full bg-raed-orange shrink-0" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Support Callout */}
        <section className="pb-16 sm:pb-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
            <div className="rounded-3xl border border-raed-green/15 bg-white p-8 sm:p-12 shadow-xs">
              <h3 className="text-xl sm:text-2xl font-bold text-raed-green">
                لم تجد إجابة لسؤالك؟
              </h3>
              <p className="mt-2 text-xs sm:text-sm text-raed-green/75 max-w-xl mx-auto leading-relaxed">
                يسعدنا دائماً استقبال استفساراتك وسؤالك المباشر، وسنرد عليك بكل عناية.
              </p>

              {supportEmail ? (
                <div className="mt-6">
                  <a
                    href={`mailto:${supportEmail}`}
                    className="inline-flex items-center gap-2 rounded-xl bg-raed-green px-5 py-3 text-xs sm:text-sm font-bold text-white shadow-xs hover:bg-raed-green-light transition-all"
                  >
                    <Mail className="h-4 w-4 text-raed-orange" />
                    <span>تواصل معنا عبر البريد: {supportEmail}</span>
                  </a>
                </div>
              ) : (
                <div className="mt-6 text-xs text-raed-green/70">
                  الموقع قيد التجهيز وسيُعلن عن قنوات الدعم فور الإطلاق الرسمي.
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer supportEmail={supportEmail} />
    </div>
  );
}

export default function FaqPage() {
  return <FaqClient />;
}
