-- يختبر كتالوج الورش والاستشارات: البذرة (كلها مسودات)، العرض العام للمنشور فقط، الصلاحيات، تسجيل الاهتمام ومعالجته.
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000003', 'g2@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'ffffffff-0000-0000-0000-000000000004';
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002', 'ابن أول', current_date - interval '7 years'),
  ('cccccccc-0000-0000-0000-000000000002', 'ffffffff-0000-0000-0000-000000000003', 'ابن ثانٍ', current_date - interval '8 years');

\i ../seed/offerings.sql

-- ١) البذرة
select t.ok((select count(*) from public.offerings) = 77, '77 عنصرًا (72 ورشة + 5 خدمات استشارية)');
select t.ok((select count(*) from public.offerings where kind = 'workshop') = 72, '72 ورشة');
select t.ok((select count(*) from public.offerings where kind = 'consultation') = 5, '5 خدمات استشارية');
select t.ok((select count(*) from public.offerings where status <> 'draft') = 0, 'كلها مسودات (لا نشر تلقائي)');
select t.ok((select count(*) from public.offerings where kind = 'workshop' and domain = 'religious') = 13, '13 ورشة دينية (3 لكل فئة + «أنا القيم» المُسنَدة)');
select t.ok((select count(*) from public.offerings where kind = 'workshop' and domain is null) = 0, 'كل الورش لها محور (الست العامة أُسندت)');
select t.ok((select count(*) from public.offerings where kind = 'workshop' and domain is not null and source like '%الورش التدريبية%') = 60, '60 ورشة من وثائق المجالات الخمسة');
select t.ok((select count(*) from public.offerings where kind = 'consultation' and age_min is not null) = 0, 'الاستشارات بلا فئة عمرية');
select t.ok((select bool_and(source <> '') from public.offerings), 'كل عنصر له مصدر من ملفات المشروع');
select t.ok((select count(*) from public.offerings where price_note is not null) = 5, 'ما ورد له سعر في الدليل فقط (الاستشارات) يحمل ملاحظة سعر');
\i ../seed/offerings.sql
select t.ok((select count(*) from public.offerings) = 77, 'إعادة التشغيل آمنة بلا تكرار');

-- ٢) العرض العام: المنشور فقط
select t.as_anon();
select t.ok((select count(*) from public.offerings) = 0, 'الزائر لا يرى المسودات');
select t.as_service();
update public.offerings set status = 'published' where slug = 'ws-health-6-9-1';
select t.ok((select published_at is not null from public.offerings where slug = 'ws-health-6-9-1'), 'ختم تاريخ النشر');
select t.as_anon();
select t.ok((select count(*) from public.offerings) = 1, 'الزائر يرى المنشور فقط');
select t.denied($$update public.offerings set status = 'published'$$, 'الزائر لا ينشر (لا امتياز كتابة للزائر أصلًا)');
select t.as_service();
select t.ok((select count(*) from public.offerings where status = 'published') = 1, 'لم يتغير شيء بعد محاولة الزائر');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.offerings) = 1, 'ولي الأمر يرى المنشور فقط');
select t.denied($$insert into public.offerings (slug, kind, title, age_min, age_max, goal, source) values ('x-test', 'workshop', 'ورشة', 6, 9, 'هدف', 'م')$$, 'ولي الأمر لا يضيف عروضًا');

-- ٣) الإدارة
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.offerings) = 77, 'الإدارة ترى المسودات والمنشور');
update public.offerings set status = 'published' where slug = 'svc-5';
select t.ok((select count(*) from public.audit_logs where entity = 'offerings' and action = 'update') >= 1, 'نشر العرض يُسجَّل في التدقيق');
update public.offerings set status = 'draft' where slug = 'svc-5';
select t.ok((select published_at is null from public.offerings where slug = 'svc-5'), 'إرجاعه لمسودة يمسح تاريخ النشر');
delete from public.offerings where slug = 'ws-health-6-9-1';
select t.ok(exists (select 1 from public.offerings where slug = 'ws-health-6-9-1'), 'لا حذف لعرض منشور');
delete from public.offerings where slug = 'ws-health-6-9-3';
select t.ok(not exists (select 1 from public.offerings where slug = 'ws-health-6-9-3'), 'حذف المسودة جائز');
select t.denied($$insert into public.offerings (slug, kind, title, goal, source) values ('bad-workshop', 'workshop', 'ورشة بلا فئة', 'هدف', 'م')$$, 'الورشة تشترط فئة عمرية');
select t.denied($$insert into public.offerings (slug, kind, title, age_min, age_max, goal, source) values ('bad-age', 'workshop', 'ورشة', 12, 9, 'هدف', 'م')$$, 'الحد الأدنى للعمر لا يتجاوز الأعلى');
select t.denied($$update public.offerings set goal = null, description = null, status = 'published' where slug = 'svc-5'$$, 'لا نشر لعرض بلا هدف ولا وصف');

-- ٤) تسجيل الاهتمام
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), 'cccccccc-0000-0000-0000-000000000001', 'نرغب بموعد مسائي');
select t.denied($$select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), null, null)$$, 'اهتمام مفتوح مكرر مرفوض');
select t.denied($$select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-2'), null, null)$$, 'لا اهتمام بعرض غير منشور');
select t.denied($$select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), 'cccccccc-0000-0000-0000-000000000002', null)$$, 'لا ربط بابن ولي آخر');
select t.denied($$insert into public.offering_interests (offering_id, guardian_id) values ((select id from public.offerings limit 1), 'ffffffff-0000-0000-0000-000000000002')$$, 'لا إدراج مباشر للاهتمامات');
select t.ok((select count(*) from public.offering_interests) = 1, 'ولي الأمر يرى اهتمامه');

select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.ok((select count(*) from public.offering_interests) = 0, 'ولي آخر لا يرى اهتمام غيره');
select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), null, null);
select t.ok((select count(*) from public.offering_interests) = 1, 'ولي آخر يسجّل اهتمامه على نفس العرض');

select t.as_service();
select t.ok((select count(*) from public.notifications where link = '/admin/offerings') >= 2, 'أُشعرت الإدارة بكل اهتمام');

select t.as_anon();
select t.denied($$select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), null, null)$$, 'الزائر لا يسجّل اهتمامًا');

select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), null, null)$$, 'غير ولي الأمر لا يسجّل اهتمامًا');

-- ٥) المعالجة
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.admin_set_interest_status((select id from public.offering_interests limit 1), 'contacted')$$, 'ولي الأمر لا يعالج الاهتمامات');

select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.ok((select count(*) from public.offering_interests) = 0, 'مشرف بلا صلاحية لا يرى الاهتمامات');
select t.denied($$select public.admin_set_interest_status((select id from public.offering_interests limit 1), 'contacted')$$, 'مشرف بلا صلاحية لا يعالج');

select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.offering_interests) = 2, 'المدير يرى كل الاهتمامات');
select public.admin_set_interest_status((select id from public.offering_interests where guardian_id = 'ffffffff-0000-0000-0000-000000000002'), 'contacted');
select t.ok((select status = 'contacted' and handled_by is not null from public.offering_interests where guardian_id = 'ffffffff-0000-0000-0000-000000000002'), 'تُسجَّل المعالجة ومن قام بها');
select t.denied($$select public.admin_set_interest_status((select id from public.offering_interests limit 1), 'new')$$, 'حالة غير صالحة مرفوضة');
select public.admin_set_interest_status((select id from public.offering_interests where guardian_id = 'ffffffff-0000-0000-0000-000000000002'), 'closed');
select t.denied($$select public.admin_set_interest_status((select id from public.offering_interests where guardian_id = 'ffffffff-0000-0000-0000-000000000002'), 'contacted')$$, 'لا تعديل لطلب مغلق');

select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.express_offering_interest((select id from public.offerings where slug = 'ws-health-6-9-1'), null, null);
select t.ok((select count(*) from public.offering_interests) = 2, 'بعد الإغلاق يجوز تسجيل اهتمام جديد بنفس العرض');

select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity = 'offering_interests') = 2, 'قرارات المعالجة في التدقيق');

\echo ✅ اكتملت اختبارات كتالوج الورش والاستشارات
