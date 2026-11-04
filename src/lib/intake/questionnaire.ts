/**
 * أسئلة التقييم التعريفي (النسخة v1). مصدر البنود: الأهداف الرئيسية للمحاور الخمسة (V1.1) ووثيقة «الخدمات المجانية»
 * (استبيان ولي الأمر + قائمة ملاحظة المدرب). الصياغة مسودة تُراجَع من مديرة المحتوى العلمي، وأي تعديل يرفع النسخة.
 * النتائج اقتراح يعرضه النظام للمدرب والإدارة فقط ولا يحدّد المسار تلقائيًا (قرارات MVP).
 */

export const INTAKE_VERSION = 'v1';

export const INTAKE_DOMAINS = [
  'psychological',
  'social',
  'religious',
  'health',
  'personal',
] as const;
export type IntakeDomain = (typeof INTAKE_DOMAINS)[number];

export type IntakeItem = { id: string; domain: IntakeDomain; text: string };

/** مقياس 1..4 كما يلاحظه ولي الأمر في البيت. */
export const PARENT_SCALE = [
  { value: 1, label: 'نادرًا' },
  { value: 2, label: 'أحيانًا' },
  { value: 3, label: 'غالبًا' },
  { value: 4, label: 'دائمًا' },
] as const;

export const PARENT_ITEMS: readonly IntakeItem[] = [
  {
    id: 'psy1',
    domain: 'psychological',
    text: 'يستطيع تسمية مشاعره (فرح، حزن، غضب، خوف) والتعبير عنها بالكلام.',
  },
  {
    id: 'psy2',
    domain: 'psychological',
    text: 'يهدأ بعد الغضب أو الانزعاج خلال وقت معقول دون نوبات طويلة.',
  },
  {
    id: 'psy3',
    domain: 'psychological',
    text: 'يعيد المحاولة بعد الفشل أو الخطأ ولا ينهار أو يستسلم سريعًا.',
  },
  { id: 'psy4', domain: 'psychological', text: 'يتحدث عن نفسه وقدراته بثقة وتقدير.' },
  { id: 'soc1', domain: 'social', text: 'يبدأ الحديث مع أقرانه أو الكبار ويعبّر عن رأيه بوضوح.' },
  { id: 'soc2', domain: 'social', text: 'يتعاون في اللعب والمهام ويشارك دوره مع الآخرين.' },
  { id: 'soc3', domain: 'social', text: 'يلاحظ مشاعر الآخرين ويراعيها (تعاطف، اعتذار، مواساة).' },
  { id: 'soc4', domain: 'social', text: 'يكوّن صداقات ويحافظ عليها ويحل الخلافات بهدوء.' },
  { id: 'rel1', domain: 'religious', text: 'يظهر اهتمامًا بالعبادات المناسبة لعمره ويسأل عنها.' },
  { id: 'rel2', domain: 'religious', text: 'يلتزم بالصدق والأمانة في أقواله وتصرفاته.' },
  {
    id: 'rel3',
    domain: 'religious',
    text: 'يتأدب بآداب الإسلام اليومية (السلام، الشكر، الدعاء، بر الوالدين).',
  },
  { id: 'rel4', domain: 'religious', text: 'يربط بين القيم التي يتعلمها وسلوكه في المواقف.' },
  { id: 'hea1', domain: 'health', text: 'ينام ويستيقظ في مواعيد منتظمة ويحصل على نوم كافٍ.' },
  { id: 'hea2', domain: 'health', text: 'يتناول طعامًا متنوعًا ويقبل الخضروات والفواكه.' },
  { id: 'hea3', domain: 'health', text: 'يمارس حركة أو رياضة ويحدّ من وقت الشاشات باتفاق معه.' },
  { id: 'hea4', domain: 'health', text: 'يهتم بنظافته الشخصية دون تذكير متكرر.' },
  { id: 'per1', domain: 'personal', text: 'يتحمل مسؤولية أغراضه ومهامه المناسبة لعمره.' },
  { id: 'per2', domain: 'personal', text: 'ينظّم وقته ويبدأ واجباته دون مطاردة مستمرة.' },
  { id: 'per3', domain: 'personal', text: 'يضع لنفسه أهدافًا صغيرة ويعمل عليها حتى ينجزها.' },
  { id: 'per4', domain: 'personal', text: 'يظهر فضولًا وحبًّا للتعلم وتجربة أشياء جديدة.' },
];

/** مقياس ملاحظة المدرب 1..4. */
export const COACH_SCALE = [
  { value: 1, label: 'ضعيف' },
  { value: 2, label: 'مقبول' },
  { value: 3, label: 'جيد' },
  { value: 4, label: 'ممتاز' },
] as const;

export const COACH_ITEMS: readonly { id: string; text: string }[] = [
  { id: 'rapport', text: 'ارتاح للمدرب وتجاوب معه منذ البداية.' },
  { id: 'attention', text: 'حافظ على انتباهه طوال الجلسة المصغّرة.' },
  { id: 'speech', text: 'عبّر بوضوح وبجمل مناسبة لعمره.' },
  { id: 'emotion', text: 'ظهر وعيه بمشاعره وقدرته على تسميتها.' },
  { id: 'social', text: 'تفاعل اجتماعيًا (تواصل بصري، دور في الحوار، آداب الحديث).' },
  { id: 'values', text: 'أبدى فهمًا للقيم والسلوك في السيناريوهات المطروحة.' },
  { id: 'tech', text: 'تعامل بارتياح مع الجلسة عبر الفيديو.' },
  { id: 'motivation', text: 'أبدى حماسًا للتحديات والمشاركة.' },
];

export const PARENT_ITEM_IDS = PARENT_ITEMS.map((i) => i.id);
export const COACH_ITEM_IDS = COACH_ITEMS.map((i) => i.id);
