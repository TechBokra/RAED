/**
 * مواضع نصوص الصفحات التسويقية (الرئيسية وترويسات الصفحات العامة). كل موضع بمفتاح ثابت ونصه الافتراضي
 * (ما يظهر عند عدم وجود نص معدَّل منشور). أضف موضعًا جديدًا هنا ثم استعمله في المكوّن بـ `t('<المفتاح>')`.
 */
export type SlotDef = {
  key: string;
  page: string;
  section: string;
  field: string;
  text: string;
  /** حد أقصى للطول؛ الافتراضي 300 للقصير و4000 للطويل. */
  max?: number;
  /** رموز `{{name}}` المسموحة داخل النص (يستبدلها المكوّن). */
  tokens?: readonly string[];
};

import { SECTION_PAGES, SECTION_SLOTS } from './marketing-sections';

const s = <const T extends SlotDef>(d: T): T => d;

const CORE_SLOTS = [
  // ───────── الرئيسية: الواجهة ─────────
  s({
    key: 'home.hero.badge',
    page: 'home',
    section: 'الواجهة',
    field: 'الشارة',
    text: 'تدريب شخصي للأطفال والمراهقين من ٦ إلى ١٨ سنة',
  }),
  s({
    key: 'home.hero.title',
    page: 'home',
    section: 'الواجهة',
    field: 'العنوان (الجزء الأول)',
    text: 'بناء جيل',
  }),
  s({
    key: 'home.hero.title-accent',
    page: 'home',
    section: 'الواجهة',
    field: 'العنوان (الجزء الملوّن)',
    text: 'واعٍ، قوي، ومُلهم',
  }),
  s({
    key: 'home.hero.lead',
    page: 'home',
    section: 'الواجهة',
    field: 'الوصف',
    text: 'جلسة فردية كل أسبوع مع مدرب معتمد، وتحدٍّ يومي ممتع داخل المنصة، وتقارير تطمئن ولي الأمر على تقدّم طفله.',
  }),
  s({
    key: 'home.hero.cta-primary',
    page: 'home',
    section: 'الواجهة',
    field: 'زر الدعوة الأول',
    text: 'ابدأ الآن',
  }),
  s({
    key: 'home.hero.cta-secondary',
    page: 'home',
    section: 'الواجهة',
    field: 'زر الدعوة الثاني',
    text: 'الباقات والأسعار',
  }),
  s({
    key: 'home.hero.how-link',
    page: 'home',
    section: 'الواجهة',
    field: 'رابط «كيف تعمل»',
    text: 'كيف تعمل الجلسات؟',
  }),
  s({
    key: 'home.hero.h1.title',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ١: العنوان',
    text: '٥ محاور تكاملية',
  }),
  s({
    key: 'home.hero.h1.text',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ١: الوصف',
    text: 'نفسي واجتماعي وديني وصحي وشخصي',
  }),
  s({
    key: 'home.hero.h2.title',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ٢: العنوان',
    text: 'جلسة أسبوعية',
  }),
  s({
    key: 'home.hero.h2.text',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ٢: الوصف',
    text: 'مع مدرب معتمد، وتحدٍّ يومي داخل المنصة',
  }),
  s({
    key: 'home.hero.h3.title',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ٣: العنوان',
    text: 'منهج منظم يُكيَّف لطفلك',
  }),
  s({
    key: 'home.hero.h3.text',
    page: 'home',
    section: 'الواجهة',
    field: 'ميزة ٣: الوصف',
    text: 'يراعي نقاط قوة الطفل واهتماماته',
  }),

  // ───────── الرئيسية: رحلة الطفل ─────────
  s({
    key: 'home.journey.title',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'العنوان',
    text: 'رحلة طفلك في أربع خطوات',
  }),
  s({
    key: 'home.journey.s1.title',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ١: العنوان',
    text: 'التقييم والاستكشاف',
  }),
  s({
    key: 'home.journey.s1.text',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ١: الوصف',
    text: 'نتعرّف على طفلك من ثلاث زوايا قبل البداية.',
  }),
  s({
    key: 'home.journey.s2.title',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٢: العنوان',
    text: 'مسار منظم يُكيَّف لطفلك',
  }),
  s({
    key: 'home.journey.s2.text',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٢: الوصف',
    text: 'منهج لفئته العمرية يراعي طبيعته ونقاط قوته.',
  }),
  s({
    key: 'home.journey.s3.title',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٣: العنوان',
    text: 'جلسة أسبوعية وتحدٍّ يومي',
  }),
  s({
    key: 'home.journey.s3.text',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٣: الوصف',
    text: 'جلسة فيديو ٤٠ دقيقة مع مدرب، وتطبيق يومي قصير.',
  }),
  s({
    key: 'home.journey.s4.title',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٤: العنوان',
    text: 'متابعة وتقارير',
  }),
  s({
    key: 'home.journey.s4.text',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الخطوة ٤: الوصف',
    text: 'تقارير تُطلعك على التقدم وتوصيات للبيت.',
  }),
  s({
    key: 'home.journey.link',
    page: 'home',
    section: 'رحلة الطفل',
    field: 'الرابط',
    text: 'التفاصيل الكاملة للرحلة',
  }),

  // ───────── الرئيسية: المحاور ─────────
  s({
    key: 'home.pillars.title',
    page: 'home',
    section: 'المحاور',
    field: 'العنوان',
    text: 'خمسة محاور لشخصية متوازنة',
  }),
  s({
    key: 'home.pillars.psychological.name',
    page: 'home',
    section: 'المحاور',
    field: 'النفسي: الاسم',
    text: 'المحور النفسي',
  }),
  s({
    key: 'home.pillars.psychological.text',
    page: 'home',
    section: 'المحاور',
    field: 'النفسي: الوصف',
    text: 'الوعي الذاتي والمشاعر والمرونة',
  }),
  s({
    key: 'home.pillars.social.name',
    page: 'home',
    section: 'المحاور',
    field: 'الاجتماعي: الاسم',
    text: 'المحور الاجتماعي',
  }),
  s({
    key: 'home.pillars.social.text',
    page: 'home',
    section: 'المحاور',
    field: 'الاجتماعي: الوصف',
    text: 'التواصل والقيادة وحل النزاعات',
  }),
  s({
    key: 'home.pillars.religious.name',
    page: 'home',
    section: 'المحاور',
    field: 'الديني: الاسم',
    text: 'المحور الديني والقيمي',
  }),
  s({
    key: 'home.pillars.religious.text',
    page: 'home',
    section: 'المحاور',
    field: 'الديني: الوصف',
    text: 'الأخلاق والهوية والأمانة',
  }),
  s({
    key: 'home.pillars.health.name',
    page: 'home',
    section: 'المحاور',
    field: 'الصحي: الاسم',
    text: 'المحور الصحي',
  }),
  s({
    key: 'home.pillars.health.text',
    page: 'home',
    section: 'المحاور',
    field: 'الصحي: الوصف',
    text: 'العادات البدنية والذهنية والنشاط',
  }),
  s({
    key: 'home.pillars.personal.name',
    page: 'home',
    section: 'المحاور',
    field: 'الشخصي: الاسم',
    text: 'المحور الشخصي',
  }),
  s({
    key: 'home.pillars.personal.text',
    page: 'home',
    section: 'المحاور',
    field: 'الشخصي: الوصف',
    text: 'التفكير النقدي وإدارة الوقت',
  }),
  s({
    key: 'home.pillars.link',
    page: 'home',
    section: 'المحاور',
    field: 'الرابط',
    text: 'استكشف المحاور بالتفصيل',
  }),

  // ───────── الرئيسية: الباقات ─────────
  s({
    key: 'home.plans.title',
    page: 'home',
    section: 'الباقات',
    field: 'العنوان',
    text: 'الباقات',
  }),
  s({
    key: 'home.plans.with-price',
    page: 'home',
    section: 'الباقات',
    field: 'الوصف عند وجود باقات (يحوي {{price}} للسعر)',
    text: 'للجلسة الواحدة {{price}} في الباقة الأطول، وأعلى قليلًا في الباقات الأقصر. السعر الإجمالي معلن قبل أي التزام.',
    tokens: ['price'],
  }),
  s({
    key: 'home.plans.soon',
    page: 'home',
    section: 'الباقات',
    field: 'الوصف عند عدم وجود باقات مفتوحة',
    text: 'باب الاشتراك يفتح قريبًا. أنشئ حسابك الآن وأضف ملف طفلك لتكون جاهزًا.',
  }),
  s({
    key: 'home.plans.generic',
    page: 'home',
    section: 'الباقات',
    field: 'الوصف عند تعذّر تحميل الباقات',
    text: 'اطّلع على تفاصيل الباقات وطريقة الاشتراك والدفع.',
  }),
  s({
    key: 'home.plans.cta-plans',
    page: 'home',
    section: 'الباقات',
    field: 'الزر عند وجود باقات',
    text: 'شاهد الباقات',
  }),
  s({
    key: 'home.plans.cta-details',
    page: 'home',
    section: 'الباقات',
    field: 'الزر عند عدم وجودها',
    text: 'تفاصيل الاشتراك',
  }),

  // ───────── الرئيسية: الدعوة الختامية ─────────
  s({
    key: 'home.cta.title',
    page: 'home',
    section: 'الدعوة الختامية',
    field: 'العنوان',
    text: 'جاهز لتبدأ رحلة طفلك؟',
  }),
  s({
    key: 'home.cta.text',
    page: 'home',
    section: 'الدعوة الختامية',
    field: 'الوصف',
    text: 'أنشئ حساب ولي الأمر، وأضف ملف طفلك، وتعرّف على المسار المناسب لعمره.',
  }),
  s({
    key: 'home.cta.primary',
    page: 'home',
    section: 'الدعوة الختامية',
    field: 'الزر الأول',
    text: 'إنشاء حساب ولي أمر',
  }),
  s({
    key: 'home.cta.secondary',
    page: 'home',
    section: 'الدعوة الختامية',
    field: 'الزر الثاني',
    text: 'الأسئلة الشائعة',
  }),

  // ───────── ترويسات الصفحات العامة ─────────
  s({
    key: 'about.hero.eyebrow',
    page: 'about',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'عن رائد',
  }),
  s({
    key: 'about.hero.title',
    page: 'about',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'من نحن وكيف نعمل',
  }),
  s({
    key: 'about.hero.lead',
    page: 'about',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'رؤيتنا ورسالتنا وقيمنا، ومعايير الجودة التي نلتزم بها في المحتوى والمدربين.',
  }),
  s({
    key: 'pillars.hero.eyebrow',
    page: 'pillars',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'المحاور',
  }),
  s({
    key: 'pillars.hero.title',
    page: 'pillars',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'خمسة محاور لشخصية متوازنة',
  }),
  s({
    key: 'pillars.hero.lead',
    page: 'pillars',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'اختر أي محور لتتعرف على مهاراته، وكيف تُدرَّب في الجلسة، ومثال على التحدي اليومي.',
  }),
  s({
    key: 'pricing.hero.eyebrow',
    page: 'pricing',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'الباقات',
  }),
  s({
    key: 'pricing.hero.title',
    page: 'pricing',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'اشتراك واضح، وسعر معلن قبل أي التزام',
  }),
  s({
    key: 'pricing.hero.lead',
    page: 'pricing',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'كل الباقات تتضمن جلسات أسبوعية مع مدرب معتمد. تعرض الصفحة السعر الإجمالي وسعر الجلسة كما هي في النظام.',
  }),
  s({
    key: 'workshops.hero.eyebrow',
    page: 'workshops',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'الورش والاستشارات',
  }),
  s({
    key: 'workshops.hero.title',
    page: 'workshops',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'ورش قصيرة بمواعيد معلنة ومقاعد محدودة',
  }),
  s({
    key: 'workshops.hero.lead',
    page: 'workshops',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'إلى جانب الجلسات الأسبوعية، نقدّم ورشًا تدريبية في المحاور الخمسة وخدمات استشارية للأسر والمدارس. احجز مقعدك في الموعد المعلن، أو سجّل اهتمامك بورشة لم يُحدَّد موعدها بعد.',
  }),
  s({
    key: 'workshops.tab.workshops.label',
    page: 'workshops',
    section: 'التبويبات',
    field: 'عنوان تبويب الورش',
    text: 'ورش',
    max: 40,
  }),
  s({
    key: 'workshops.tab.workshops.lead',
    page: 'workshops',
    section: 'التبويبات',
    field: 'تمهيد تبويب الورش',
    text: 'ورش تدريبية قصيرة في المحاور الخمسة، بمواعيد معلنة ومقاعد محدودة. احجز مقعدك في موعد معلن، أو سجّل اهتمامك بورشة لم يُحدَّد موعدها بعد.',
  }),
  s({
    key: 'workshops.tab.consultations.label',
    page: 'workshops',
    section: 'التبويبات',
    field: 'عنوان تبويب الخدمات الاستشارية',
    text: 'خدمات استشارية',
    max: 40,
  }),
  s({
    key: 'workshops.tab.consultations.lead',
    page: 'workshops',
    section: 'التبويبات',
    field: 'تمهيد تبويب الخدمات الاستشارية',
    text: 'خدمات استشارية للأسر والمدارس، تُقدَّم بحسب حالة طفلك أو احتياج مدرستك. سجّل اهتمامك بالخدمة وسنتواصل معك لتحديد الموعد المناسب.',
  }),
  s({
    key: 'faq.hero.eyebrow',
    page: 'faq',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'إجابات واضحة وشفافة',
  }),
  s({
    key: 'faq.hero.title',
    page: 'faq',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'الأسئلة الشائعة',
  }),
  s({
    key: 'faq.hero.lead',
    page: 'faq',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'جمعنا لكم إجابات وافية عن آلية عمل الجلسات، الفئات العمرية، سياسات التأجيل والدفع، والالتزام بأمان وخصوصية الطفل.',
  }),
  s({
    key: 'trainers.hero.eyebrow',
    page: 'trainers',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'المدربون',
  }),
  s({
    key: 'trainers.hero.title',
    page: 'trainers',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'من هو مدرب رائد؟ وكيف نعتمده؟',
  }),
  s({
    key: 'trainers.hero.lead',
    page: 'trainers',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'اعتماد المدرب في رائد داخلي: نختار المدربين ونقيّمهم ونعتمدهم بأنفسنا وفق دليل مكتوب، ولا نقدّمه كشهادة من جهة خارجية. نعرض هنا المعايير والخطوات كما هي.',
  }),
  s({
    key: 'assessment.hero.eyebrow',
    page: 'assessment',
    section: 'الترويسة',
    field: 'الوسم',
    text: 'البداية',
  }),
  s({
    key: 'assessment.hero.title',
    page: 'assessment',
    section: 'الترويسة',
    field: 'العنوان',
    text: 'نتعرّف على طفلك أولًا',
  }),
  s({
    key: 'assessment.hero.lead',
    page: 'assessment',
    section: 'الترويسة',
    field: 'الوصف',
    text: 'تقييم مبدئي من ثلاث زوايا يسبق الجلسات، حتى يناسب المسار طبيعة كل طفل.',
  }),
] as const;

export const MARKETING_SLOTS = [...CORE_SLOTS, ...SECTION_SLOTS] as const;

export type MarketingKey = (typeof MARKETING_SLOTS)[number]['key'];

export const MARKETING_PAGES: Readonly<Record<string, string>> = {
  home: 'الرئيسية',
  about: 'عن رائد',
  pillars: 'المحاور',
  pricing: 'الأسعار',
  workshops: 'الورش والاستشارات',
  faq: 'الأسئلة الشائعة',
  trainers: 'المدربون',
  assessment: 'التقييم',
  ...SECTION_PAGES,
};
