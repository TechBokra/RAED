# رائد (RAED)

منصة عربية للتدريب الشخصي للأطفال والمراهقين (6–18 سنة): جلسة فردية أسبوعية مع مدرب معتمد، وتحدٍّ يومي بنقاط وشارات، وتقارير لولي الأمر. في خمسة مجالات: النفسي، الاجتماعي، الديني، الصحي، الشخصي.

> مستودع **خاص**. تطوّره شركة تيك بكرة للحلول البرمجية المتكاملة.

**نطاق MVP:** فئة 6–9 سنوات، المجالان النفسي والاجتماعي (36 جلسة)، القاهرة الكبرى — [`docs/decisions.md`](docs/decisions.md).
**الحالة والخطة:** [`docs/roadmap.md`](docs/roadmap.md) (مصدر الحقيقة الوحيد للتقدم).

## التقنية

Next.js 16 (App Router) · React 19 · TypeScript صارم · Tailwind 4 · Supabase (Auth، Postgres مع RLS، Storage) · Zod · Vitest · Daily (غرف الفيديو) · Cloudinary (صور عامة فقط) · Vercel. مدير الحزم: **bun**.

## ابدأ من هنا

| أريد أن… | اقرأ |
|---|---|
| أفهم قواعد العمل (الصدق، حماية الأطفال) | [`AI-BRIEF.md`](AI-BRIEF.md) |
| أعرف أين أضع الكود وكيف أضيف ميزة | [`docs/architecture.md`](docs/architecture.md) |
| أعرف المعايير الملزمة وما يُفرض آليًا | [`docs/engineering-standards.md`](docs/engineering-standards.md) |
| أفهم لماذا اتُّخذ قرار معماري | [`docs/adr/`](docs/adr/) |
| أرى فهرس كل الوثائق | [`docs/README.md`](docs/README.md) |

## التشغيل محليًا

```bash
bun install
cp .env.example .env.local   # أسماء المتغيرات فقط؛ املأ ما تحتاجه
bun run dev                  # http://localhost:3000
```

## الأوامر

| الأمر | الغرض |
|---|---|
| `bun run verify` | **قبل أي رفعة**: تنسيق + lint + أنواع + اختبارات + كود غير مستخدم (knip) |
| `bun run lint:fix` | يصلح ترتيب الاستيراد وما يُصلَح آليًا |
| `bun run format` | تنسيق Prettier |
| `bun run test` / `test:watch` | اختبارات الوحدات والاختبارات المعمارية |
| `bun run build` | بناء الإنتاج (يشغّل lint وأنواع واختبارات قبل `next build`) |
| `bun run db:test` | اختبارات قاعدة البيانات (RLS، مُشغِّلات، دوال) على Postgres محلي |

### اختبار قاعدة البيانات

```bash
bash supabase/tests/start-local-pg.sh   # خادم Postgres 16 مؤقت (socket في /tmp، المنفذ 54329)
bun run db:test
```

لكل ملف اختبار قاعدة جديدة: `00_supabase_shim.sql` (محاكاة بسيطة لـSupabase، للاختبار فقط) ثم كل الـmigrations ثم `helpers.sql` ثم الاختبار؛ يفشل عند أول انتهاك. أي تغيير في `supabase/migrations/` يلزمه اختبار وتطبيق على المشروع الحقيقي وتوليد الأنواع (انظر [`docs/architecture.md`](docs/architecture.md) §«إضافة ميزة»).

## CI

GitHub Actions على كل رفعة: `verify` (تنسيق، lint، أنواع، اختبارات، knip، بناء) و`db` (اختبارات قاعدة البيانات على Postgres 16).

## المراجع (خارج المستودع)

المواصفات الكاملة (التصور الموحد، قرارات MVP، مواصفات MVP، الخطة المالية، المنهج) محفوظة في مشروع **RAED** على Claude. لا تُنسخ البيانات الحساسة إلى هذا المستودع.
