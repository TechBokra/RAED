-- يختبر إصلاحات التدقيق الأمني (20261115174055): كل ثغرة تُجرَّب كما يفعل المهاجم ثم يُتحقق أنها مغلقة،
-- وأن المسار المشروع بجوارها ما زال يعمل.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email) values
  ('5ec00000-0000-0000-0000-000000000001', 'boss@example.test'),
  ('5ec00000-0000-0000-0000-000000000002', 'g1@example.test'),
  ('5ec00000-0000-0000-0000-000000000003', 'ins@example.test'),
  ('5ec00000-0000-0000-0000-000000000004', 'teen@students.test'),
  ('5ec00000-0000-0000-0000-000000000005', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = '5ec00000-0000-0000-0000-000000000001';
update public.user_profiles set role = 'instructor' where id = '5ec00000-0000-0000-0000-000000000003';
update public.user_profiles set role = 'student' where id = '5ec00000-0000-0000-0000-000000000004';

insert into public.admin_roles (id, name, permissions) values
  ('5ec00000-0000-0000-0000-0000000000a1', 'مستخدمون فقط', array['canManageUsers']),
  ('5ec00000-0000-0000-0000-0000000000a2', 'كل شيء', array['canManageUsers', 'canConfirmPayments', 'canManageSettings', 'canManageIncidents']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '5ec00000-0000-0000-0000-0000000000a1'
 where id = '5ec00000-0000-0000-0000-000000000005';

-- مراهق (16) بحساب خاص: فوق حد سرية المراهق الافتراضي (13)
insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('5ec00000-0000-0000-0000-0000000000c1', '5ec00000-0000-0000-0000-000000000002', 'مراهق',
   (current_date - interval '16 years 2 months')::date, '5ec00000-0000-0000-0000-000000000004');
insert into public.instructors (id, user_id, display_name, status) values
  ('5ec00000-0000-0000-0000-0000000000b1', '5ec00000-0000-0000-0000-000000000003', 'مدرب', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('5ec00000-0000-0000-0000-0000000000d1', 'sec-16-18', 'برنامج 16-18', '16-18', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '5ec00000-0000-0000-0000-0000000000d1', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now()
  from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('5ec00000-0000-0000-0000-0000000000e1', '5ec00000-0000-0000-0000-0000000000d1', 'خطة 12', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('5ec00000-0000-0000-0000-0000000000f1', '5ec00000-0000-0000-0000-000000000002', '5ec00000-0000-0000-0000-0000000000c1',
   '5ec00000-0000-0000-0000-0000000000e1', 'pending_payment', '5ec00000-0000-0000-0000-0000000000b1');
update public.enrollments set status = 'active' where id = '5ec00000-0000-0000-0000-0000000000f1';
update public.sessions
   set instructor_id = '5ec00000-0000-0000-0000-0000000000b1', status = 'scheduled', scheduled_at = now() - interval '2 hours'
 where enrollment_id = '5ec00000-0000-0000-0000-0000000000f1' and position = 1;

-- ══ ع-1: ولي الأمر لا يُسقط سرية المراهق بتغيير تاريخ الميلاد ══
select t.as_user('5ec00000-0000-0000-0000-000000000002');
select t.denied($q$ update public.child_profiles set birth_date = (current_date - interval '9 years')::date
                     where id = '5ec00000-0000-0000-0000-0000000000c1' $q$,
  'ع-1: ولي الأمر لا يعدّل تاريخ ميلاد ابنه');
select t.denied($q$ update public.child_profiles set archived_at = now()
                     where id = '5ec00000-0000-0000-0000-0000000000c1' $q$,
  'ع-1: ولي الأمر لا يؤرشف الملف مباشرة');
update public.child_profiles set full_name = 'مراهق معدَّل' where id = '5ec00000-0000-0000-0000-0000000000c1';
select t.ok((select full_name from public.child_profiles where id = '5ec00000-0000-0000-0000-0000000000c1') = 'مراهق معدَّل',
  'ع-1: تعديل الاسم ما زال متاحًا لولي الأمر');
select t.as_service();
select t.ok(public.teen_domain_private('5ec00000-0000-0000-0000-0000000000c1', 'psychological'),
  'ع-1: سرية المراهق ما زالت قائمة بعد المحاولة');

select t.as_user('5ec00000-0000-0000-0000-000000000001');
update public.child_profiles set birth_date = (current_date - interval '16 years 3 months')::date
 where id = '5ec00000-0000-0000-0000-0000000000c1';
select t.as_service();
select t.ok(exists (select 1 from public.audit_logs
                     where entity = 'child_profiles' and entity_id = '5ec00000-0000-0000-0000-0000000000c1'
                       and details -> 'changes' ? 'birth_date'),
  'ع-1: تصحيح الإدارة لتاريخ الميلاد يُسجَّل في سجل القرارات');

-- ══ ع-2: الموقوف لا يصل، والوصول ينتهي بانتهاء الاشتراك ══
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.ok((select count(*) from public.child_profiles) = 1, 'ع-2: المدرب النشط يرى طفل اشتراكه الفعّال');

select t.as_service();
update public.instructors set status = 'suspended' where id = '5ec00000-0000-0000-0000-0000000000b1';
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.ok(public.my_instructor_id() is null, 'ع-2: المدرب الموقوف بلا معرّف مدرب');
select t.ok((select count(*) from public.child_profiles) = 0, 'ع-2: المدرب الموقوف لا يرى أي طفل');
select t.ok((select count(*) from public.sessions) = 0, 'ع-2: المدرب الموقوف لا يرى الجلسات');
select t.ok(public.session_party_role((select id from public.sessions where position = 1)) is null,
  'ك-1: المدرب الموقوف ليس طرفًا في الجلسة (لا تذكرة غرفة)');

select t.as_service();
update public.instructors set status = 'active' where id = '5ec00000-0000-0000-0000-0000000000b1';
update public.user_profiles set suspended_at = now(), suspension_reason = 'اختبار' where id = '5ec00000-0000-0000-0000-000000000003';
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.ok(public.my_instructor_id() is null, 'ع-2: حساب موقوف = لا معرّف مدرب حتى لو ملف المدرب نشط');
select t.as_service();
update public.user_profiles set suspended_at = null, suspension_reason = null where id = '5ec00000-0000-0000-0000-000000000003';

update public.user_profiles set suspended_at = now(), suspension_reason = 'اختبار' where id = '5ec00000-0000-0000-0000-000000000002';
select t.as_user('5ec00000-0000-0000-0000-000000000002');
select t.ok(public.my_child_ids() = '{}', 'ع-2: ولي أمر موقوف بلا قائمة أبناء');
select t.ok(public.my_enrollment_ids() = '{}', 'ع-2: ولي أمر موقوف بلا قائمة اشتراكات');
select t.as_service();
update public.user_profiles set suspended_at = null, suspension_reason = null where id = '5ec00000-0000-0000-0000-000000000002';

-- ══ ك-3: تقرير الجلسة ══
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.denied($q$ select public.submit_session_report((select id from public.sessions where position = 1),
                     'present', 'met', 4::smallint, 'كلمني على 01012345678', 'توصية') $q$,
  'ك-3: رقم هاتف في ملخص التقرير مرفوض');
select t.denied($q$ select public.submit_session_report((select id from public.sessions where position = 1),
                     'present', 'met', 4::smallint, 'ملخص', 'تابعوني على انستجرام') $q$,
  'ك-3: حساب تواصل في توصية البيت مرفوض');
select public.submit_session_report((select id from public.sessions where position = 1), 'present', 'met', 4::smallint, 'ملخص سليم', 'توصية سليمة');
select t.ok((select count(*) from public.session_reports) = 1, 'ك-3: التقرير السليم يُحفظ');

select t.as_user('5ec00000-0000-0000-0000-000000000004');
select t.ok((select count(*) from public.session_reports) = 0, 'ك-3: حساب الطفل لا يقرأ تقارير الجلسات');
select t.as_user('5ec00000-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.session_reports) = 1, 'ك-3: ولي الأمر ما زال يقرأ تقرير جلسة ابنه');

select t.as_service();
update public.session_reports set created_at = now() - interval '8 days';
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.denied($q$ select public.submit_session_report((select id from public.sessions where position = 1),
                     'absent') $q$,
  'ك-3: تعديل التقرير بعد 7 أيام مرفوض للمدرب');

-- ══ ع-2 (تتمة): بعد 30 يومًا من انتهاء الاشتراك لا يرى المدرب الطفل ══
select t.as_service();
set session_replication_role = replica;
update public.enrollments set status = 'completed', updated_at = now() - interval '40 days'
 where id = '5ec00000-0000-0000-0000-0000000000f1';
set session_replication_role = origin;
select t.as_user('5ec00000-0000-0000-0000-000000000003');
select t.ok((select count(*) from public.child_profiles) = 0, 'ع-2: لا رؤية لملف الطفل بعد 30 يومًا من انتهاء الاشتراك');
select t.as_service();
set session_replication_role = replica;
update public.enrollments set status = 'active', updated_at = now() where id = '5ec00000-0000-0000-0000-0000000000f1';
set session_replication_role = origin;

-- ══ ع-4: مفاتيح الإطلاق تُفرض في القاعدة ══
update public.site_settings
   set value = value || '{"messages.parent_trainer": false, "enrollment.open": false, "members.signup_open": false, "trainers.applications_open": false}'::jsonb
 where key = 'features.flags';
select t.ok(not public.feature_on('messages.parent_trainer'), 'ع-4: المفتاح المغلق يُقرأ مغلقًا');
select t.ok(public.feature_on('messages.coach'), 'ع-4: المفتاح المفتوح يُقرأ مفتوحًا');

select t.as_user('5ec00000-0000-0000-0000-000000000002');
select t.denied($q$ select public.send_trainer_message('5ec00000-0000-0000-0000-0000000000f1', 'مرحبًا', 'message') $q$,
  'ع-4: المراسلة مرفوضة من الـAPI والمفتاح مغلق');
select t.as_service();
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('5ec00000-0000-0000-0000-0000000000c2', '5ec00000-0000-0000-0000-000000000002', 'أخ', (current_date - interval '17 years')::date);
select t.as_user('5ec00000-0000-0000-0000-000000000002');
select t.denied($q$ insert into public.enrollments (guardian_id, child_id, plan_id)
                     values ('5ec00000-0000-0000-0000-000000000002', '5ec00000-0000-0000-0000-0000000000c2', '5ec00000-0000-0000-0000-0000000000e1') $q$,
  'ع-4: اشتراك جديد مرفوض والمفتاح مغلق');
select t.as_service();
select t.denied($q$ insert into auth.users (id, email, raw_user_meta_data) values
                     ('5ec00000-0000-0000-0000-000000000099', 'm@example.test',
                      jsonb_build_object('signup_kind', 'member', 'birth_date', (current_date - interval '16 years')::date)) $q$,
  'ع-4: تسجيل «مستخدم» مرفوض والمفتاح مغلق');
insert into auth.users (id, email) values ('5ec00000-0000-0000-0000-000000000098', 'g9@example.test');
select t.ok((select role from public.user_profiles where id = '5ec00000-0000-0000-0000-000000000098') = 'guardian',
  'ع-4: إنشاء حساب ولي أمر لا يتأثر بمفتاح «مستخدم»');
select t.as_anon();
select t.denied($q$ select public.submit_join_request('متقدم', '01000000000', 'a@example.test', 'القاهرة', date '1990-05-05', 'male',
                     'bachelor', 'تربية', 'القاهرة', 2012, false, 0, '', '{}'::public.age_band[],
                     array['psychological']::public.content_domain[], array['6-9']::public.age_band[], '{}'::text[], 'متقدم', true) $q$,
  'ع-4: طلب انضمام مرفوض والمفتاح مغلق');

select t.as_service();
update public.site_settings
   set value = value || '{"messages.parent_trainer": true, "enrollment.open": true, "members.signup_open": true, "trainers.applications_open": true}'::jsonb
 where key = 'features.flags';
select t.as_user('5ec00000-0000-0000-0000-000000000002');
insert into public.enrollments (guardian_id, child_id, plan_id, payment_method, payment_reference)
values ('5ec00000-0000-0000-0000-000000000002', '5ec00000-0000-0000-0000-0000000000c2', '5ec00000-0000-0000-0000-0000000000e1', 'instapay', 'RAED-FORGED');
select t.ok((select payment_method is null and payment_reference <> 'RAED-FORGED' and payment_reference like 'RAED-%'
               from public.enrollments where child_id = '5ec00000-0000-0000-0000-0000000000c2'),
  'م-2: حقول الدفع لا تُؤخذ من ولي الأمر عند الإدراج');

-- ══ ع-3: مشرف «المستخدمين» لا يرفع نفسه ولا يمسّ المديرين ══
select t.as_user('5ec00000-0000-0000-0000-000000000005');
select t.denied($q$ update public.user_profiles set admin_role_id = '5ec00000-0000-0000-0000-0000000000a2'
                     where id = '5ec00000-0000-0000-0000-000000000005' $q$,
  'ع-3: المشرف لا يسند لنفسه دورًا أقوى');
select t.denied($q$ update public.user_profiles set suspended_at = now(), suspension_reason = 'x'
                     where id = '5ec00000-0000-0000-0000-000000000001' $q$,
  'ع-3: المشرف لا يوقف المدير العام');
select t.denied($q$ update public.user_profiles set archived_at = now()
                     where id = '5ec00000-0000-0000-0000-000000000005' $q$,
  'ع-3: المشرف لا يغيّر حالة حسابه');
update public.user_profiles set suspended_at = now(), suspension_reason = 'أوقفته الإدارة' where id = '5ec00000-0000-0000-0000-000000000002';
select t.as_service();
select t.ok((select suspended_at is not null from public.user_profiles where id = '5ec00000-0000-0000-0000-000000000002'),
  'ع-3: المشرف ما زال يوقف حساب ولي أمر');
update public.user_profiles set suspended_at = null, suspension_reason = null where id = '5ec00000-0000-0000-0000-000000000002';

select t.as_user('5ec00000-0000-0000-0000-000000000001');
update public.user_profiles set admin_role_id = '5ec00000-0000-0000-0000-0000000000a2' where id = '5ec00000-0000-0000-0000-000000000005';
select t.as_service();
select t.ok((select admin_role_id = '5ec00000-0000-0000-0000-0000000000a2' from public.user_profiles where id = '5ec00000-0000-0000-0000-000000000005'),
  'ع-3: المدير العام يغيّر الدور الإداري');

-- ══ م-4: الامتيازات الزائدة ══
select t.ok(not has_table_privilege('anon', 'public.user_profiles', 'truncate'), 'م-4: لا TRUNCATE للزائر');
select t.ok(not has_table_privilege('authenticated', 'public.child_profiles', 'truncate'), 'م-4: لا TRUNCATE للمسجَّل');
select t.ok(not has_table_privilege('anon', 'public.join_requests', 'insert'), 'م-4: لا كتابة مباشرة للزائر');
select t.ok(has_table_privilege('anon', 'public.programs', 'select'), 'م-4: القراءة العامة للزائر باقية');
select t.ok(has_table_privilege('authenticated', 'public.child_profiles', 'insert'), 'م-4: كتابة المسجَّل باقية (تحكمها RLS)');

select t.as_service();
\echo ✅ اكتملت اختبارات إصلاحات التدقيق الأمني
