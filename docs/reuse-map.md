# خريطة النقل من «بداية الرحلة» (Alrehla_T)

المصدر: `TechBokra/Alrehla_T`، مجلد `client/` (Next.js + Supabase). مسارات الملفات أدناه نسبةً إلى `client/src/` (تحققتُ من وجودها كلها في آخر نسخة). **نسخ انتقائي**: ننقل الملف فقط حين نحتاجه، ونكتب migration تأسيسية جديدة بالجداول المطلوبة وحدها.

> ⚠️ لا تنسخ بيانات أو مفاتيح أو نصوص تسويقية خاصة بالرحلة. وكل ملف منقول يُراجَع على قواعد `AI-BRIEF.md` (لا بيانات مخترعة، RLS، لا `as any`).

## يُنقل مع تعديل

| الوحدة | الملفات المصدر | التعديل |
|---|---|---|
| الحسابات والصلاحيات | `lib/auth-guard.ts`، `lib/permissions.ts`، `lib/supabase/*`، `actions/auth.ts`، `actions/admin-permissions.ts` | حذف أدوار الناشر/مقدم الخدمة؛ إضافة صلاحية مشرف الجودة |
| الطفل وحسابه | `actions/student-accounts.ts`، `lib/child-photos.ts`، المركز العائلي | `MAX_DEPENDENT_AGE` = 12 يبقى؛ تاريخ الميلاد إلزامي |
| الفئات العمرية | `lib/age-bands.ts` | استبدال بفئات رائد (6–9/10–12/13–15/16–18) |
| الباقات والاشتراك | `actions/bookings.ts`، `lib/bookings/create-sessions.ts` | برامج/تسجيلات بخطط 12/36/72، وربط كل جلسة بـ`curriculum_session_id` |
| غرف الفيديو | `lib/daily.ts`، `actions/rooms.ts`، `actions/recordings.ts` | كما هي |
| التسجيل | `lib/session-recording.ts`، `lib/recording-purge.ts`، cron `recordings` | معطّل افتراضيًا |
| التأجيل | `lib/reschedule-policy.ts`، `actions/session-change-requests.ts` | كما هي |
| التذكيرات | `lib/session-reminders.ts`، cron `session-reminders` | نص مناسب للأطفال |
| تقرير الجلسة | `actions/sessions.ts` (`session_reports`) | توسيع: أهداف الجلسة والمشاركة والتوصية |
| البلاغات | `lib/incidents.ts`، `actions/incidents.ts` | كما هي + مسار تصعيد نفسي |
| المدربون | `actions/join-requests.ts`، `lib/instructor-onboarding.ts`، `lib/instructor-approval.ts`، جداول `training_*` | اعتماد مجال × فئة، أجر ثابت للجلسة |
| الدفع اليدوي | `actions/payments.ts`، `lib/payments/*`، `actions/discount-codes.ts` | حذف XPay من MVP؛ سياسة الاسترداد |
| الإشعارات والمهام | `lib/notifications.ts`، `actions/notifications.ts`، `actions/work-tasks.ts`، `actions/support.ts`، `lib/audit.ts` | أحداث جديدة |
| التقييمات | `actions/reviews.ts`، `lib/review-eligibility.ts` | تقييم جلسات |
| المحتوى | `actions/content.ts`، `actions/blog.ts`، صفحات privacy/terms/support | كتابة محتوى رائد |
| الملفات الخاصة | `lib/private-files.ts`، `lib/cloudinary-private.ts`، `actions/account-deletion.ts` | كما هي |
| النماذج الموحّدة | `components/forms/*` + اختبار `forms-guard` | كما هي |
| إعدادات المشروع | `eslint.config.mjs`، `vitest.config.ts`، `tsconfig.json`، `.github/workflows/ci.yml` | تنظيف الأسماء |

## لا يُنقل
متجر «إنها لك» والمنتجات والشحن والعناوين والطلبات المطبوعة، الناشرون والرسامون وأصحاب الصوت، صندوق الرحلة، الإضافات، خدمات الكتابة المستقلة، مقدمو الخدمة، «أقلام الرحلة» (aqlam)، مسار القصص (story_*)، تطبيق `admin/` (Vite/Refine؛ غير مكتمل).

## يُبنى جديدًا
`curriculum_sessions` · `challenge_items` · `challenge_assignments` · `points_ledger` · `badges` · `child_badges` · `intake_assessments` · `session_feedback` · `weekly_reports` · `trainer_accreditations` · `session_qa_reviews` — انظر «مواصفات MVP» (القسم 3.1).

## ترتيب النقل المقترح
1. أساس المشروع (Next.js + TS + Tailwind + Vitest + CI) وأنواع Supabase.
2. migration تأسيسية: المستخدمون والأدوار والأطفال والمدربون والباقات والتسجيلات والجلسات والتقارير والبلاغات والإشعارات والمهام والتدقيق.
3. الحسابات والدخول.
4. الاشتراك والدفع اليدوي وتوليد الجلسات.
5. غرف الفيديو والتذكير والتأجيل.
6. ثم الوحدات الجديدة (المنهج، التحديات، النقاط، التقارير).
