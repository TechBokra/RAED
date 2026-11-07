-- يختبر طلبات الطالب لولي أمره: الهوية، العمر، التكرار والحد، فلتر التواصل، قرار الولي، الإنجاز المحسوب، والعزل.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();
insert into auth.users (id, email, raw_user_meta_data) values
  ('66666666-6666-6666-6666-000000000001', 'boss@example.test', '{"full_name":"المدير"}'),
  ('66666666-6666-6666-6666-000000000002', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('66666666-6666-6666-6666-000000000003', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('66666666-6666-6666-6666-000000000004', 'kid1@students.test', '{}'),
  ('66666666-6666-6666-6666-000000000005', 'kid2@students.test', '{}');
update public.user_profiles set role = 'super_admin' where id = '66666666-6666-6666-6666-000000000001';
update public.user_profiles set role = 'student' where id in ('66666666-6666-6666-6666-000000000004', '66666666-6666-6666-6666-000000000005');

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('66666666-6666-0000-0000-0000000000a1', '66666666-6666-6666-6666-000000000002', 'سارة', (current_date - interval '8 years 1 month')::date, '66666666-6666-6666-6666-000000000004'),
  ('66666666-6666-0000-0000-0000000000a2', '66666666-6666-6666-6666-000000000003', 'يوسف', (current_date - interval '8 years 2 months')::date, '66666666-6666-6666-6666-000000000005');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('66666666-6666-0000-0000-0000000000c1', 'pr-6-9', 'برنامج 6-9', '6-9', array['psychological']::public.content_domain[], true),
  ('66666666-6666-0000-0000-0000000000c2', 'pr-13-15', 'برنامج 13-15', '13-15', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '66666666-6666-0000-0000-0000000000c1', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '66666666-6666-0000-0000-0000000000c2', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('66666666-6666-0000-0000-0000000000f1', '66666666-6666-0000-0000-0000000000c1', 'باقة 12', 12, 3, 7200, true),
  ('66666666-6666-0000-0000-0000000000f2', '66666666-6666-0000-0000-0000000000c2', 'باقة المراهقين', 12, 3, 7200, true);

insert into public.offerings (id, slug, kind, title, age_min, age_max, goal, source, status) values
  ('66666666-6666-0000-0000-0000000000e1', 'pr-ws', 'workshop', 'ورشة للصغار', 6, 9, 'هدف', 'م', 'published'),
  ('66666666-6666-0000-0000-0000000000e2', 'pr-ws-teen', 'workshop', 'ورشة للمراهقين', 13, 15, 'هدف', 'م', 'published');

select t.as_user('66666666-6666-6666-6666-000000000001');
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e1', now() + interval '5 days', 60, 1, 150, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset s1_
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e2', now() + interval '6 days', 60, 5, 150, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset steen_
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e1', now() + interval '8 days', 60, 5, 0, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset x1_
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e1', now() + interval '9 days', 60, 5, 0, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset x2_
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e1', now() + interval '10 days', 60, 5, 0, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset x3_
select public.admin_add_workshop_session('66666666-6666-0000-0000-0000000000e1', now() + interval '11 days', 60, 5, 0, '66666666-6666-6666-6666-000000000001'::uuid, null, null) as id \gset x4_

-- ١) الهوية والعزل
select t.as_anon();
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, null)$$, 'الزائر لا يطلب');
select t.as_user('66666666-6666-6666-6666-000000000002');
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, null)$$, 'ولي الأمر لا يطلب بدل ابنه');
select t.denied($$insert into public.purchase_requests (child_id, guardian_id, requested_by, kind, plan_id) values ('66666666-6666-0000-0000-0000000000a1', '66666666-6666-6666-6666-000000000002', '66666666-6666-6666-6666-000000000002', 'plan', '66666666-6666-0000-0000-0000000000f1')$$, 'لا كتابة مباشرة في الجدول');
select t.denied($$select * from public.purchase_requests$$, 'لا قراءة مباشرة من الجدول');

-- ٢) طلب باقة
select t.as_user('66666666-6666-6666-6666-000000000004');
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f2', null, null)$$, 'باقة لا تناسب العمر');
select t.denied($$select public.request_purchase('plan', null, null, null)$$, 'الباقة مطلوبة');
select t.denied($$select public.request_purchase('other', '66666666-6666-0000-0000-0000000000f1', null, null)$$, 'نوع غير معروف');
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, 'كلمني على 01012345678')$$, 'الملاحظة بلا رقم هاتف');
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, 'تعال واتساب')$$, 'الملاحظة بلا قناة خارجية');
select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, 'أحب هذه الباقة') as id \gset r1_
select t.ok((select status from public.my_purchase_requests() where request_id = :'r1_id') = 'pending', 'الطلب معلّق');
select t.denied($$select public.request_purchase('plan', '66666666-6666-0000-0000-0000000000f1', null, null)$$, 'لا طلب معلّق مكرر لنفس الباقة');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '66666666-6666-6666-6666-000000000002' and link = '/account/requests') = 1, 'إشعار لولي الأمر بالطلب');
select t.ok((select count(*) from public.audit_logs where entity = 'purchase_requests' and action = 'create') = 1, 'الإنشاء مسجّل');

-- نداء PostgREST: وسائط مسمّاة بلا الهدف الآخر (كان يفشل لغياب القيمة الافتراضية)
select t.as_user('66666666-6666-6666-6666-000000000005');
select public.request_purchase(p_kind => 'plan', p_plan => '66666666-6666-0000-0000-0000000000f1'::uuid) as id \gset named_
select t.ok(:'named_id' is not null, 'الطلب بوسائط مسمّاة (باقة فقط) يعمل');
select public.cancel_purchase_request(:'named_id'::uuid);

-- ٣) طلب ورشة
select t.as_user('66666666-6666-6666-6666-000000000004');
select t.denied($$select public.request_purchase('workshop', null, '$$ || :'steen_id' || $$', null)$$, 'ورشة خارج فئته العمرية');
select t.denied($$select public.request_purchase('workshop', null, null, null)$$, 'الموعد مطلوب');
select public.request_purchase('workshop', null, :'s1_id', null) as id \gset r2_
select t.ok((select kind from public.my_purchase_requests() where request_id = :'r2_id') = 'workshop', 'طلب ورشة');

-- موعد اكتملت مقاعده (السعة 1) لا يُطلب
select t.as_user('66666666-6666-6666-6666-000000000003');
select public.book_workshop(:'s1_id', '66666666-6666-0000-0000-0000000000a2') as id \gset bk_
select t.as_user('66666666-6666-6666-6666-000000000005');
select t.denied($$select public.request_purchase('workshop', null, '$$ || :'s1_id' || $$', null)$$, 'موعد مكتمل المقاعد لا يُطلب');

-- ٤) الحد الأقصى للمعلّقة: 5
select t.as_user('66666666-6666-6666-6666-000000000004');
select public.request_purchase('workshop', null, :'x1_id', null) as id \gset q1_
select public.request_purchase('workshop', null, :'x2_id', null) as id \gset q2_
select public.request_purchase('workshop', null, :'x3_id', null) as id \gset q3_
select t.denied($$select public.request_purchase('workshop', null, '$$ || :'x4_id' || $$', null)$$, 'لا أكثر من 5 طلبات معلّقة');

-- ٥) إلغاء الطالب
select t.as_user('66666666-6666-6666-6666-000000000005');
select t.denied($$select public.cancel_purchase_request('$$ || :'q1_id' || $$')$$, 'طالب آخر لا يلغي طلب غيره');
select t.ok((select count(*) from public.my_purchase_requests() where status <> 'cancelled') = 0, 'الطالب لا يرى إلا طلباته');
select t.as_user('66666666-6666-6666-6666-000000000004');
select public.cancel_purchase_request(:'q1_id'::uuid);
select t.ok((select status from public.my_purchase_requests() where request_id = :'q1_id') = 'cancelled', 'الإلغاء يعمل للمعلّق');
select t.denied($$select public.cancel_purchase_request('$$ || :'q1_id' || $$')$$, 'لا إلغاء لما أُلغي');

-- ٦) قرار ولي الأمر
select t.as_user('66666666-6666-6666-6666-000000000003');
select t.denied($$select public.decide_purchase_request('$$ || :'r1_id' || $$', true, null)$$, 'ولي أمر آخر لا يقرر');
select t.ok((select count(*) from public.guardian_purchase_requests() where status <> 'cancelled') = 0, 'ولي الأمر الآخر لا يرى الطلبات');
select t.ok(public.pending_purchase_requests_count() = 0, 'عدّاد الآخر صفر');
select t.as_user('66666666-6666-6666-6666-000000000002');
select t.ok(public.pending_purchase_requests_count() = 4, 'عدّاد المعلّق: باقة وورشة واثنان');
select t.denied($$select public.decide_purchase_request('$$ || :'r1_id' || $$', true, 'اتصل على 01012345678')$$, 'ملاحظة القرار بلا بيانات تواصل');
select t.denied($$select public.decide_purchase_request('$$ || :'r1_id' || $$', null, null)$$, 'القرار مطلوب');
select public.decide_purchase_request(:'r1_id'::uuid, true, 'بالتوفيق');
select public.decide_purchase_request(:'r2_id'::uuid, false, 'ليس الآن');
select t.denied($$select public.decide_purchase_request('$$ || :'r1_id' || $$', false, null)$$, 'لا قرار ثانٍ');
select t.ok((select status from public.guardian_purchase_requests() where request_id = :'r1_id') = 'approved', 'الموافقة');
select t.ok((select status from public.guardian_purchase_requests() where request_id = :'r2_id') = 'declined', 'الاعتذار');
select t.ok((select price from public.guardian_purchase_requests() where request_id = :'r1_id') = 7200
        and (select target_name from public.guardian_purchase_requests() where request_id = :'r1_id') = 'باقة 12'
        and (select available from public.guardian_purchase_requests() where request_id = :'r1_id'), 'تفاصيل الباقة للولي: الاسم والسعر والتوفر');
select t.ok(not (select fulfilled from public.guardian_purchase_requests() where request_id = :'r1_id'), 'لم يُنجز بعد');
select t.ok(public.pending_purchase_requests_count() = 2, 'العدّاد بعد القرارين');

-- إشعار الطالب بالقرار
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '66666666-6666-6666-6666-000000000004' and link = '/student/requests') = 2, 'إشعار للطالب بكل قرار');

-- ٧) الإنجاز المحسوب: اشتراك لاحق للموافقة
select t.as_user('66666666-6666-6666-6666-000000000002');
insert into public.enrollments (guardian_id, child_id, plan_id)
values ('66666666-6666-6666-6666-000000000002', '66666666-6666-0000-0000-0000000000a1', '66666666-6666-0000-0000-0000000000f1');
select t.ok((select fulfilled from public.guardian_purchase_requests() where request_id = :'r1_id'), 'بعد إنشاء الاشتراك يصير الطلب مُنجزًا');

-- ٨) الطالب يرى قراره وملاحظته
select t.as_user('66666666-6666-6666-6666-000000000004');
select t.ok((select decision_note from public.my_purchase_requests() where request_id = :'r1_id') = 'بالتوفيق', 'الطالب يرى ملاحظة ولي أمره');
select t.denied($$select public.cancel_purchase_request('$$ || :'r1_id' || $$')$$, 'لا إلغاء بعد الرد');

-- ٩) إيقاف الباقة يجعل الهدف غير متاح للولي
select t.as_service();
update public.program_plans set is_active = false where id = '66666666-6666-0000-0000-0000000000f1';
select t.as_user('66666666-6666-6666-6666-000000000002');
select t.ok(not (select available from public.guardian_purchase_requests() where request_id = :'r1_id'), 'الباقة الموقوفة تظهر غير متاحة');

select 'purchase_requests ✅' as done;
