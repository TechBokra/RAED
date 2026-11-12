# دليل البنية والصيانة

> يشرح **أين** يوضع كل شيء و**كيف** تُضاف ميزة بلا كسر الاتساق. القواعد الملزمة في [`engineering-standards.md`](engineering-standards.md)، وما يُفرض آليًا مذكور هنا بعلامة 🔒 (اختبار معماري أو ESLint يفشل عند المخالفة).

## 1) خريطة المجلدات

```
src/
  app/                  صفحات ومسارات (App Router). عرض فقط. لكل دور مجموعة: account/ student/ instructor/ admin/
  actions/              الكتابة ('use server'): تحقق ← صلاحية ← استدعاء القاعدة ← Result. ملف لكل مجال.
                        ما يخص جمهورًا واحدًا في مجلد باسمه: actions/admin/ (مثل admin/kpis)، والمشترك في الجذر
  data/                 القراءة فقط (استعلامات) وتحويلها لأشكال عرض. ملف لكل مجال، بالتجميع نفسه:
                        data/admin/ و data/guardian/ و data/instructor/ تطابق مجموعات app/، وبقية المجالات في مجلدات: site و student و commerce و sessions و messages و content-import
  components/
    ui/                 لبنات مشتركة: styles، Field، FormMessage/InlineMessage/FieldError، LoadError/EmptyState
    forms/ support/     نماذج أولياء الأمور والجلسات (useActionState)
    admin/              نماذج وأزرار لوحة الإدارة
    dashboard/          مكوّنات عرض صرفة (props فقط) — مجال AI Studio
    *.tsx               أقسام الصفحات التسويقية — مجال AI Studio (تُركَّب في app/about و/pillars و/assessment و/how-it-works)
    marketing/          مكوّنات الرئيسية والباقات (CC): HomeJourney وHomePillars وHomePlansTeaser وPlanCards وPageHero
  lib/                  منطق نقي وأدوات بلا واجهة (انظر §3)
  types/supabase.ts     مولَّد من القاعدة الحقيقية (لا يُعدَّل يدويًا)
  proxy.ts              تجديد الجلسة وحماية المسارات حسب الدور
supabase/
  migrations/           مصدر الحقيقة لقاعدة البيانات: خط أساس واحد (`…_baseline.sql`) ثم migrations جديدة بعده (لا يُعدَّل ملف مُطبَّق؛ ADR 0023)
  tests/                اختبارات القاعدة (*.test.sql) + shim ومساعدات
  seed/                 مولّدات وبذور المحتوى الحقيقي (منهج، تحديات)
tests/                  اختبارات معمارية وأمنية على مستوى المشروع
docs/                   المعايير، القرارات (adr/)، الخطة، المواصفات
```

## 2) الطبقات (الاعتماد من الأعلى للأسفل فقط 🔒)

```
app ──► components ──► lib
 ├────► data ────────► lib, types           (قراءة)
 └────► actions ─────► data, lib, types     (كتابة)
```

- الصفحات والمكوّنات **لا تستورد Supabase** 🔒. القراءة عبر `data/` والكتابة عبر `actions/`.
- `lib/` لا يعتمد على `app/` ولا `components/` ولا `actions/` 🔒، وفيه المنطق الذي يمكن اختباره بلا قاعدة بيانات.
- **كل منطق أعمال قابل للاختبار يذهب إلى `lib/`** (حساب، سياسة، ترتيب، تحقق) ويُختبر بـVitest؛ طبقتا `data/` و`actions/` تبقيان رقيقتين (جلب ثم تحويل، أو تحقق ثم استدعاء).

## 3) `lib/` — ما فيها وما يُعاد استعماله

| الملف/المجلد | الغرض | متى تستعمله |
|---|---|---|
| `result.ts` | `Result`، `fail/ok`، `ActionState`، `FormAction`، `AdminPayload`، `SERVICE_UNAVAILABLE`، `UNEXPECTED_ERROR` | كل action ونموذج |
| `forms.ts` | `formString`، `formOptional` لقراءة FormData | أول سطر في كل action 🔒 (لا دوال محلية) |
| `db-errors.ts` | `dbUserMessage(error)`: يعرض رسائل القيود العربية ويخفي ما سواها | كل `if (error)` من القاعدة 🔒 |
| `ids.ts` | `isUuid` لمعرّفات المسارات | كل صفحة `[id]` 🔒 |
| `cairo-time.ts` | `cairoToday`، `cairoLocalToIso` (يراعي التوقيت الصيفي) | أي تاريخ/موعد؛ العرض في `format.ts` |
| `format.ts` | `formatCairoDateTime`، `formatEgp`، `firstName` | العرض |
| `labels.ts` | تسميات عربية لقيم القاعدة | العرض |
| `age.ts` | العمر والفئة العمرية (تطابق `age_band_for` في القاعدة) | |
| `auth/` | أدوار، صلاحيات، `requireUser/requireRole/requirePermission`، مخططات الدخول | حماية الصفحات والـactions |
| `session-support/` | بلاغات، تغيير موعد، تقييم الجلسة، جودة: مخططات + سياسات + إحصاءات | |
| `admin/` `children/` `enrollment/` `instructor/` | مخططات Zod وقواعد كل مجال | |
| `supabase/` | عملاء الخادم والإدارة (service role) وتجديد الجلسة | **الخادم فقط** 🔒 |
| `env.ts` | قراءة المتغيرات وتحققها (الوحيد المسموح له بقراءة الأسرار) 🔒 | |

## 4) نمط الـAction الموحّد

```ts
'use server';
export async function doThingAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const profile = await requirePermission('canManageX');          // 1) من يملك الصلاحية (القاعدة تعيد الفحص)
  const parsed = schema.safeParse({ id: formString(formData, 'id') });   // 2) تحقق Zod بالعربية
  if (!parsed.success) { const { message, field } = firstIssue(parsed.error); return fail(message, field); }
  const supabase = await createServerSupabase();
  if (!supabase) return fail(SERVICE_UNAVAILABLE);
  const { error } = await supabase.rpc('do_thing', { ... });      // 3) القاعدة تفرض القواعد
  if (error) { console.error('doThing failed', { code: error.code }); return fail(dbUserMessage(error)); }
  revalidatePath('/admin/x');                                      // 4) تحديث العرض
  return ok({ message: 'تم.' });                                   // 5) نتيجة صادقة
}
```

- **ترجع ولا ترمي** 🔒. لا تسجَّل بيانات شخصية أو نص بلاغ؛ الرمز فقط.
- الصلاحية في الخادم **وفي القاعدة** (الأولى لرسالة أوضح، والثانية الحارس الحقيقي).

## 5) إضافة ميزة (قائمة تحقق)

1. **القاعدة** (إن لزم): migration جديد برأس يذكر «الغرض» 🔒، RLS على كل جدول 🔒، دوال `security definer` مع `set search_path = public` وسحب `execute` من `public/anon`، واختبار `*.test.sql` يغطي الصلاحيات والحالات الحدّية. شغّل `bun run db:test`.
2. **التطبيق على Supabase الحقيقي** (`apply_migration`) ثم **توليد الأنواع** إلى `src/types/supabase.ts` ثم `get_advisors` للأمان.
3. **`lib/`**: مخطط Zod وأي منطق نقي + اختبارات.
4. **`data/`**: استعلام القراءة (عميل المستخدم لا service role، فتحصر RLS النتائج)، ويرجع `null` عند الفشل لتعرض الصفحة `<LoadError>` لا حالة فارغة كاذبة.
5. **`actions/`**: وفق النمط في §4.
6. **الواجهة**: الصفحة في `app/` (تتحقق من المعرّف بـ`isUuid`)، النماذج من `components/ui` (`Field`، `FormMessage`، أنماط `styles`)، حالات `<EmptyState>` و`<LoadError>` صادقة.
7. **الوثائق**: حدّث `docs/roadmap.md` في نفس الـcommit. قرار معماري جديد؟ أضف ADR.
8. `bun run verify` و`bun run build` (و`db:test`) قبل الرفع.

## 6) الواجهة

- لبنات مشتركة في `components/ui`: لا تكرر `className` الطويلة للحقول والأزرار؛ استورد من `styles.ts` 🔒 (الحقول).
- النماذج: `useActionState(action, null)` + `<Field>` (تسمية + حقل + تلميح + خطأ) + `fieldProps(id, error)` للربط الإتاحي + `<FormMessage state>` للنتيجة العامة. نماذج الإدارة داخل القوائم: `<InlineMessage>`.
- قرارات ثنائية (موافقة/رفض + ملاحظة): `components/admin/DecisionForm`.
- RTL كامل: خصائص منطقية (`ms-`/`me-`/`ps-`/`pe-`)، أرقام `tabular-nums`، مواعيد بتوقيت القاهرة دائمًا.

## 7) ما يفرضه الاختبار المعماري (`tests/architecture.test.ts`)

الطبقات، أسرار وservice role، لا مسارات دخول تجريبية، لا `throw` في actions، RLS في كل migration، رأس كل migration، ثم قواعد الاتساق: لا دوال FormData محلية، لا أنواع حالة مكررة، رسائل القاعدة عبر `dbUserMessage`، تحقق المعرّف عبر `isUuid`، لا ثوابت أنماط حقول محلية، `<LoadError>` بدل النص المكرر. وفي CI أيضًا: `knip` (كود/تبعيات غير مستخدمة) و`strict` مع `noUncheckedIndexedAccess` و`exactOptionalPropertyTypes`.

## 8) الأمان (رؤوس وأسرار)

- رؤوس الأمان في `next.config.mjs` (`securityHeaders`) ومختبرة في `tests/security-headers.test.ts`. **CSP مؤجَّل** لما بعد تثبيت قائمة المصادر (Daily، Cloudinary، Supabase) — بند 6.4 في الخطة.
- `SUPABASE_SERVICE_ROLE_KEY` في `lib/env.ts` و`lib/supabase/admin.ts` فقط 🔒، ولا يُستعمل إلا في كود خادم لعمليات يقيّدها التحقق من الدور في الـaction.
- ثغرة `minimatch` المتوسطة (اعتمادية غير مباشرة لأدوات الـlint فقط، لا تصل الإنتاج) مقبولة مؤقتًا حتى يحدّث `eslint` سلسلته.
