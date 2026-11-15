import { z } from 'zod';

/**
 * مفاتيح الإطلاق: يقرّر المالك من لوحة التحكم ما يُفتح للجمهور الآن وما يؤجَّل، دون نشر كود.
 * لا تُسجَّل هنا إلا ميزات موجودة ومربوطة فعلًا؛ كل مفتاح يُفرَض في الخادم (الإجراء) وتُعرض له رسالة في الواجهة.
 * الإغلاق يُفرض مرتين: هنا في الإجراء (لرسالة واضحة)، وفي القاعدة بدالة `feature_on` (منذ 20261115) داخل دوال
 * الرسائل وطلبات الطالب وطلب الانضمام وإدراج الاشتراك وتسجيل «مستخدم»، فلا يُتجاوز بمخاطبة Supabase مباشرة.
 * استثناء: `signup.open` لا تفرضه القاعدة (المحفّز لا يميّز تسجيل الزائر من إنشاء الإدارة للحساب)؛ إغلاقه التام من إعدادات Supabase Auth.
 *
 * التخزين: صف واحد في `site_settings` بمفتاح `features.flags` وقيمته كائن { مفتاح: منطقي }.
 * غياب مفتاح أو فساد القيمة يرجع إلى الافتراضي المسجَّل أدناه.
 */

export const FEATURES_KEY = 'features.flags';

export const FEATURE_FLAGS = [
  {
    key: 'signup.open',
    label: 'فتح تسجيل أولياء الأمور',
    description:
      'عند الإغلاق تظهر صفحة التسجيل برسالة «التسجيل مغلق مؤقتًا» ويرفض الخادم أي محاولة.',
    default: true,
  },
  {
    key: 'members.signup_open',
    label: 'فتح تسجيل «مستخدم» (15–18 سنة)',
    description:
      'يسمح لمن عمره 15–18 سنة بإنشاء حسابه بنفسه. لا يستطيع الاشتراك قبل ربط حسابه بولي أمر بكود، وولي الأمر هو من يشترك ويدفع ويتابع تقدّمه.',
    default: false,
  },
  {
    key: 'enrollment.open',
    label: 'قبول اشتراكات جديدة',
    description:
      'عند الإغلاق لا يستطيع أولياء الأمور بدء اشتراك جديد؛ تبقى الاشتراكات القائمة وجلساتها كما هي.',
    default: true,
  },
  {
    key: 'trainers.applications_open',
    label: 'استقبال طلبات انضمام المدربين',
    description: 'عند الإغلاق يختفي نموذج «انضم كمدرب» وتُرفض الطلبات الجديدة.',
    default: true,
  },
  {
    key: 'messages.coach',
    label: 'رسالة المدرب الأسبوعية للطفل',
    description:
      'يكتب المدرب رسالة قصيرة أسبوعية يقرؤها الطفل (قراءة فقط ولا ردّ) ويراها ولي الأمر. تُمنع فيها بيانات التواصل الخارجي وتستطيع الإدارة إخفاءها.',
    default: false,
  },
  {
    key: 'messages.parent_trainer',
    label: 'مراسلة ولي الأمر والمدرب',
    description:
      'رسائل وطلبات لقاء بين ولي الأمر ومدرب اشتراكه الفعّال، داخل المنصة فقط ودون بيانات تواصل خارجية، بحدّ يومي ومراجعة للإدارة.',
    default: false,
  },
  {
    key: 'requests.student_open',
    label: 'طلبات الطالب إلى ولي أمره',
    description:
      'يطلب الطالب باقة أو موعد ورشة ويرسله لولي أمره، فيوافق أو يعتذر قبل أي دفع. الاشتراك والدفع يبقيان بيد ولي الأمر دائمًا.',
    default: false,
  },
  {
    key: 'engagement.weekly_path',
    label: 'رحلة الأسبوع للطالب',
    description:
      'بدل «تحدٍّ كل يوم» يرى الطالب مسارًا ثابتًا بعد كل جلسة: تحديات، مهمة تطبيق، مراجعة، وتمهيد للجلسة القادمة، مع هدف أسبوعي وجواز أختام ومستويات. بقواعد ثابتة بلا ذكاء توليدي. لا تفتحه لأسر حقيقية قبل اعتماد نص سياسة الخصوصية وشروط الاستخدام الذي يذكر ذلك.',
    default: false,
  },
  {
    key: 'growth.source_tracking',
    label: 'تسجيل قناة وصول ولي الأمر',
    description:
      'عند الفتح يُحفظ مع حساب ولي الأمر الجديد وسم الحملة التي وصل منها (مثل facebook أو whatsapp) لقياس تكلفة الاكتساب حسب القناة. لا يُحفظ شيء عن الزائر قبل التسجيل ولا يُرسَل لطرف خارجي. لا تفتحه قبل اعتماد نص سياسة الخصوصية الذي يذكر ذلك.',
    default: false,
  },
  {
    key: 'growth.invite_friend',
    label: 'دعوة صديق',
    description:
      'يرى ولي الأمر كودًا ورابط دعوة، ويُحتسب كل حساب جديد سجّل بكوده. بلا مكافآت في هذه المرحلة: قرار المكافأة (إن وُجدت) للمالك.',
    default: false,
  },
] as const;

export type FeatureKey = (typeof FEATURE_FLAGS)[number]['key'];
export type FeatureFlags = Record<FeatureKey, boolean>;

export function defaultFeatureFlags(): FeatureFlags {
  return Object.fromEntries(FEATURE_FLAGS.map((f) => [f.key, f.default])) as FeatureFlags;
}

/** يبني الحالة من صفوف `site_settings`: القيم المنطقية المعروفة فقط، وما سواها افتراضي. */
export function parseFeatureFlags(
  rows: ReadonlyArray<{ key: string; value: unknown }>,
): FeatureFlags {
  const flags = defaultFeatureFlags();
  const raw = rows.find((r) => r.key === FEATURES_KEY)?.value;
  const stored = z.record(z.string(), z.unknown()).safeParse(raw);
  if (!stored.success) return flags;
  for (const f of FEATURE_FLAGS) {
    const v = stored.data[f.key];
    if (typeof v === 'boolean') flags[f.key] = v;
  }
  return flags;
}

/** قيم النموذج: مربع اختيار لكل مفتاح (حاضر = مفتوح). */
export function featureFlagsFromForm(isChecked: (key: FeatureKey) => boolean): FeatureFlags {
  return Object.fromEntries(FEATURE_FLAGS.map((f) => [f.key, isChecked(f.key)])) as FeatureFlags;
}

export const FEATURE_CLOSED_MESSAGES: Record<FeatureKey, string> = {
  'signup.open': 'التسجيل مغلق مؤقتًا. نفتحه قريبًا؛ تابعنا على واتساب.',
  'members.signup_open':
    'تسجيل حساب «مستخدم» مغلق مؤقتًا. نفتحه قريبًا؛ يمكن لولي أمرك التسجيل وإضافتك في الوقت الحالي.',
  'enrollment.open': 'الاشتراكات الجديدة مغلقة مؤقتًا. سنعلن عن فتحها قريبًا.',
  'trainers.applications_open': 'باب التقديم للمدربين مغلق مؤقتًا. سنعلن عن فتحه قريبًا.',
  'messages.coach': 'رسائل المدرب الأسبوعية غير متاحة حاليًا. ستظهر هنا حين تُفعَّل.',
  'messages.parent_trainer': 'المراسلة مع المدرب غير متاحة حاليًا. سنعلن عن فتحها قريبًا.',
  'requests.student_open': 'إرسال الطلبات إلى ولي الأمر غير متاح حاليًا. سنعلن عن فتحه قريبًا.',
  'engagement.weekly_path': 'رحلة الأسبوع غير متاحة حاليًا. ستظهر هنا حين تُفعَّل.',
  'growth.source_tracking': 'تسجيل قناة الوصول غير مفعّل حاليًا.',
  'growth.invite_friend': 'دعوة صديق غير متاحة حاليًا. سنعلن عن فتحها قريبًا.',
};
