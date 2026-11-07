-- يختبر ميثاق السلوك المهني ووحدة حماية الطفل: التوقيع، تسجيل الوحدة، بوابة التدريب المشترك، والخصوصية.
\set ON_ERROR_STOP on
\set QUIET on

insert into auth.users (id, email) values
  ('11111111-dddd-0000-0000-000000000001', 'boss@example.test'),
  ('11111111-dddd-0000-0000-000000000002', 'plain@example.test'),
  ('11111111-dddd-0000-0000-000000000003', 'ta@example.test'),
  ('11111111-dddd-0000-0000-000000000004', 'tb@example.test'),
  ('11111111-dddd-0000-0000-000000000005', 'legacy@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-dddd-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '11111111-dddd-0000-0000-000000000002';
update public.user_profiles set role = 'instructor' where id in (
  '11111111-dddd-0000-0000-000000000003', '11111111-dddd-0000-0000-000000000004', '11111111-dddd-0000-0000-000000000005');
insert into public.instructors (id, user_id, display_name) values
  ('22222222-dddd-0000-0000-000000000001', '11111111-dddd-0000-0000-000000000003', 'مدرب أ'),
  ('22222222-dddd-0000-0000-000000000002', '11111111-dddd-0000-0000-000000000004', 'مدرب ب'),
  ('22222222-dddd-0000-0000-000000000003', '11111111-dddd-0000-0000-000000000005', 'مدرب سابق');
update public.instructors set pipeline_exempt = true where id = '22222222-dddd-0000-0000-000000000003';

-- تجهيز: المراحل الثلاث الأولى ناجحة للمدرب أ
select t.as_user('11111111-dddd-0000-0000-000000000001');
select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'initial_test', 'passed', 90);
select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'documents', 'passed');
select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'interview', 'passed');

-- ١) لا اجتياز للتدريب بلا ميثاق ولا وحدة
select t.denied($$select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'training', 'passed')$$, 'لا اجتياز التدريب بلا ميثاق ولا وحدة');

-- ٢) الوحدة وحدها لا تكفي
select public.record_child_protection_module('22222222-dddd-0000-0000-000000000001', true);
select t.denied($$select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'training', 'passed')$$, 'الوحدة دون توقيع الميثاق لا تكفي');

-- ٣) التوقيع: المدرب نفسه فقط، والنسخة الحالية فقط
select t.as_user('11111111-dddd-0000-0000-000000000002');
select t.denied($$select public.accept_trainer_charter('1.0')$$, 'غير المدرب لا يوقّع');
select t.as_user('11111111-dddd-0000-0000-000000000003');
select t.denied($$select public.accept_trainer_charter('0.9')$$, 'نسخة قديمة مرفوضة');
select t.denied($$select public.record_child_protection_module('22222222-dddd-0000-0000-000000000001', false)$$, 'المدرب لا يسجّل وحدته');
select public.accept_trainer_charter('1.0');
select t.denied($$insert into public.trainer_safeguarding (instructor_id, charter_version, charter_accepted_at) values ('22222222-dddd-0000-0000-000000000002', '1.0', now())$$, 'لا كتابة مباشرة');
update public.trainer_safeguarding set charter_version = '9.9', module_completed_at = now();
select t.as_service();
select t.ok((select charter_version from public.trainer_safeguarding where instructor_id = '22222222-dddd-0000-0000-000000000001') = '1.0' and (select module_completed_at from public.trainer_safeguarding where instructor_id = '22222222-dddd-0000-0000-000000000001') is not null, 'التعديل المباشر لا يمس شيئًا');
select t.as_user('11111111-dddd-0000-0000-000000000003');

-- ٤) الميثاق وحده لا يكفي، والاثنان معًا يكفيان
select t.as_user('11111111-dddd-0000-0000-000000000001');
select public.record_child_protection_module('22222222-dddd-0000-0000-000000000001', false);
select t.denied($$select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'training', 'passed')$$, 'الميثاق دون الوحدة لا يكفي');
select public.record_child_protection_module('22222222-dddd-0000-0000-000000000001', true);
select public.record_trainer_step('22222222-dddd-0000-0000-000000000001', 'training', 'passed');
select t.as_service();
select t.ok((select status from public.trainer_pipeline_steps where instructor_id = '22222222-dddd-0000-0000-000000000001' and step = 'training') = 'passed', 'الاثنان معًا يفتحان البوابة');
select t.ok((select module_recorded_by from public.trainer_safeguarding where instructor_id = '22222222-dddd-0000-0000-000000000001') = '11111111-dddd-0000-0000-000000000001', 'من سجّل الوحدة محفوظ');
select t.ok((select count(*) from public.audit_logs where action in ('trainer_charter_accepted', 'child_protection_module_recorded')) = 4, 'التوقيع والوحدة في التدقيق');
select t.ok((select count(*) from public.notifications where recipient_id = '11111111-dddd-0000-0000-000000000003' and message like '%وحدة حماية الطفل%') = 2, 'المدرب أُشعر بتسجيل الوحدة');

-- ٥) المعفى يوقّع بلا بوابة
select t.as_user('11111111-dddd-0000-0000-000000000005');
select public.accept_trainer_charter('1.0');
select t.as_service();
select t.ok((select charter_version from public.trainer_safeguarding where instructor_id = '22222222-dddd-0000-0000-000000000003') = '1.0', 'المدرب السابق يوقّع الميثاق أيضًا');

-- ٦) الخصوصية
select t.as_user('11111111-dddd-0000-0000-000000000003');
select t.ok((select count(*) from public.trainer_safeguarding) = 1, 'المدرب يرى صفه فقط');
select t.as_user('11111111-dddd-0000-0000-000000000004');
select t.ok((select count(*) from public.trainer_safeguarding) = 0, 'مدرب آخر لا يرى شيئًا');
select t.as_user('11111111-dddd-0000-0000-000000000002');
select t.ok((select count(*) from public.trainer_safeguarding) = 0, 'مشرف بلا صلاحية المدربين لا يرى شيئًا');
select t.as_user('11111111-dddd-0000-0000-000000000001');
select t.ok((select count(*) from public.trainer_safeguarding) = 2, 'الإدارة ترى الكل');
select t.as_anon();
select t.ok((select count(*) from public.trainer_safeguarding) = 0, 'الزائر لا يرى شيئًا');
select t.as_service();
\echo ✅ اكتملت اختبارات ميثاق المدرب ووحدة حماية الطفل
