-- يختبر: التقاط مصدر التسجيل (تنقية الوسوم، عدم إيقاف التسجيل)، كود الدعوة، قراءة الإدارة المجمّعة، وعزل الجداول عن العميل.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000aa01', 'owner@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-00000000aa05', 'adm@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000aa06', 'nope@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000bb01', 'تقارير', array['canViewReports']),
  ('00000000-0000-0000-0000-00000000bb02', 'بلا تقارير', array['canManageEnrollments']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000bb01'
  where id = '00000000-0000-0000-0000-00000000aa05';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000bb02'
  where id = '00000000-0000-0000-0000-00000000aa06';

-- ١) التنقية
select t.ok(public.attr_clean('  Facebook ') = 'facebook', 'حروف صغيرة وقصّ المسافات');
select t.ok(public.attr_clean('Spring Sale!<script>') = 'springsalescript', 'محارف غير مسموحة تُحذف');
select t.ok(public.attr_clean('   ') is null, 'الفارغ يصير null');
select t.ok(char_length(public.attr_clean(repeat('a', 200))) = 64, 'حدّ 64 حرفًا');

-- ٢) كود الدعوة: ولي الأمر فقط، ثابت، وصيغته سليمة
select t.as_user('00000000-0000-0000-0000-00000000aa01');
create temp table my1 as select public.my_referral_summary() as j;
select t.ok((select j ->> 'code' ~ '^RAED-[A-HJ-NP-Z2-9]{6}$' from my1), 'صيغة الكود سليمة بلا حروف ملتبسة');
select t.ok((select (j ->> 'invited')::int = 0 from my1), 'لا مدعوّين بعد');
select t.ok((public.my_referral_summary() ->> 'code') = (select j ->> 'code' from my1), 'الكود ثابت عند تكراره');
select t.as_anon();
select t.denied($$select public.my_referral_summary()$$, 'الزائر المجهول لا يملك كودًا');
select t.as_user('00000000-0000-0000-0000-00000000aa05');
select t.denied($$select public.my_referral_summary()$$, 'غير ولي الأمر لا يملك كودًا');

-- ٣) تسجيل بالمصدر والكود (كما يمرّره التطبيق في بيانات المستخدم الوصفية)
select t.as_service();
select j ->> 'code' as code from my1 \gset
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000cc01', 'a@example.test',
    jsonb_build_object('full_name', 'أ', 'attr_source', ' Facebook ', 'attr_medium', 'CPC',
                       'attr_campaign', 'Spring_Sale', 'attr_ref', lower(:'code'))),
  ('00000000-0000-0000-0000-00000000cc02', 'b@example.test',
    jsonb_build_object('full_name', 'ب', 'attr_source', 'facebook', 'attr_medium', 'cpc',
                       'attr_campaign', 'spring_sale')),
  ('00000000-0000-0000-0000-00000000cc03', 'c@example.test',
    jsonb_build_object('full_name', 'ج', 'attr_source', 'whatsapp')),
  ('00000000-0000-0000-0000-00000000cc04', 'd@example.test', jsonb_build_object('full_name', 'د')),
  ('00000000-0000-0000-0000-00000000cc05', 'e@example.test',
    jsonb_build_object('full_name', 'هـ', 'attr_source', 'x', 'attr_ref', 'RAED-ZZZZZZ'));

select t.ok((select source = 'facebook' and medium = 'cpc' and campaign = 'spring_sale'
               from public.signup_attributions where user_id = '00000000-0000-0000-0000-00000000cc01'), 'الوسوم تُنقّى وتُحفظ');
select t.ok((select referral_code = :'code' from public.signup_attributions where user_id = '00000000-0000-0000-0000-00000000cc01'),
  'الكود يُقرأ دون حساسية لحالة الأحرف');
select t.ok(not exists (select 1 from public.signup_attributions where user_id = '00000000-0000-0000-0000-00000000cc04'),
  'بلا وسوم لا صف (لا نخترع «مباشر»)');
select t.ok((select referral_code is null and source = 'x' from public.signup_attributions
              where user_id = '00000000-0000-0000-0000-00000000cc05'), 'كود غير موجود لا يُحفظ والوسوم تُحفظ');
select t.ok(exists (select 1 from public.user_profiles where id = '00000000-0000-0000-0000-00000000cc01'),
  'التسجيل نجح وصف الملف الشخصي موجود');

-- دعوة ثانية بالكود وحده (بلا وسوم أخرى)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000cc06', 'f@example.test', jsonb_build_object('attr_ref', :'code'));
select t.as_user('00000000-0000-0000-0000-00000000aa01');
select t.ok((public.my_referral_summary() ->> 'invited')::int = 2, 'يُحتسب المدعوّون بالكود فقط (الكود الخاطئ لا يُحتسب)');

-- ٤) العميل لا يقرأ الجدولين مباشرة
select t.as_user('00000000-0000-0000-0000-00000000cc03');
select t.ok((select count(*) from public.signup_attributions) = 0, 'ولي الأمر لا يقرأ مصادر التسجيل');
select t.ok((select count(*) from public.referral_codes) = 0, 'ولي الأمر لا يقرأ جدول الأكواد مباشرة');
select t.denied($$insert into public.signup_attributions (user_id, source) values ('00000000-0000-0000-0000-00000000cc03', 'x')$$,
  'لا كتابة مباشرة من العميل');
select t.denied($$select public.admin_signup_sources(30)$$, 'ولي الأمر لا يقرأ مصادر التسجيل المجمّعة');

-- ٥) الإدارة: الصلاحية والأعداد، بلا هوية
select t.as_user('00000000-0000-0000-0000-00000000aa06');
select t.denied($$select public.admin_signup_sources(30)$$, 'إداري بلا canViewReports مرفوض');
select t.as_anon();
select t.denied($$select public.admin_signup_sources(30)$$, 'الزائر المجهول مرفوض');

select t.as_user('00000000-0000-0000-0000-00000000aa05');
create temp table src as select public.admin_signup_sources(30) as j;
select t.ok((select (j ->> 'signups')::int = 7 from src), 'كل أولياء الأمور المسجَّلين في الفترة (بوسوم وبلا وسوم)');
select t.ok((select (j ->> 'tracked')::int = 5 from src), 'عدد من لهم مصدر محفوظ');
select t.ok((select (j ->> 'referred')::int = 2 from src), 'عدد المدعوّين');
select t.ok((select (r ->> 'signups')::int = 2 from src, jsonb_array_elements(j -> 'rows') r
              where r ->> 'source' = 'facebook' and r ->> 'campaign' = 'spring_sale'), 'التجميع حسب مصدر/وسيط/حملة');
select t.ok((select j::text !~ 'example\.test|cc0|aa0' from src), 'لا بريد ولا هوية في الناتج');
select t.ok((public.admin_signup_sources(100000) ->> 'days')::int = 365, 'المدة محدودة بسنة');

-- ٦) حذف الحساب يحذف مصدره
select t.as_service();
delete from public.user_profiles where id = '00000000-0000-0000-0000-00000000cc01';
select t.ok(not exists (select 1 from public.signup_attributions where user_id = '00000000-0000-0000-0000-00000000cc01'),
  'حذف الحساب يحذف مصدره');

\echo ✅ growth_attribution
