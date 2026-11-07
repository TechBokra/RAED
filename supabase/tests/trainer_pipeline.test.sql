-- يختبر مسار اعتماد المدرب: الترتيب، حد النجاح، الحالة التلقائية، البوابة، الإعفاء، والخصوصية.
\set ON_ERROR_STOP on
\set QUIET on

insert into auth.users (id, email) values
  ('11111111-cccc-0000-0000-000000000001', 'boss@example.test'),
  ('11111111-cccc-0000-0000-000000000002', 'plain@example.test'),
  ('11111111-cccc-0000-0000-000000000003', 'ta@example.test'),
  ('11111111-cccc-0000-0000-000000000004', 'tb@example.test'),
  ('11111111-cccc-0000-0000-000000000005', 'legacy@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-cccc-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '11111111-cccc-0000-0000-000000000002';
update public.user_profiles set role = 'instructor' where id in (
  '11111111-cccc-0000-0000-000000000003', '11111111-cccc-0000-0000-000000000004', '11111111-cccc-0000-0000-000000000005');
insert into public.instructors (id, user_id, display_name) values
  ('22222222-cccc-0000-0000-000000000001', '11111111-cccc-0000-0000-000000000003', 'مدرب أ'),
  ('22222222-cccc-0000-0000-000000000002', '11111111-cccc-0000-0000-000000000004', 'مدرب ب'),
  ('22222222-cccc-0000-0000-000000000003', '11111111-cccc-0000-0000-000000000005', 'مدرب سابق');
update public.instructors set pipeline_exempt = true where id = '22222222-cccc-0000-0000-000000000003';

-- ١) الصلاحية والترتيب وحد النجاح
select t.as_user('11111111-cccc-0000-0000-000000000002');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'passed', 90)$$, 'مشرف بلا صلاحية المدربين لا يسجّل');
select t.as_user('11111111-cccc-0000-0000-000000000003');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'passed', 90)$$, 'المدرب لا يسجّل نتيجته');
select t.as_user('11111111-cccc-0000-0000-000000000001');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'documents', 'passed')$$, 'لا مستندات قبل الاختبار');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'passed', 65)$$, 'درجة 65 لا تنجح');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'failed', 80)$$, 'درجة 80 لا تُسجَّل رسوبًا');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'passed')$$, 'الاختبار يحتاج درجة');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'bogus', 'passed')$$, 'مرحلة مجهولة');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000003', 'initial_test', 'passed', 90)$$, 'المدرب المعفى لا مسار له');

select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'failed', 50, 'يعيد لاحقًا');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'passed', 85);
select t.as_service();
select t.ok((select score from public.trainer_pipeline_steps where instructor_id = '22222222-cccc-0000-0000-000000000001' and step = 'initial_test') = 85
        and (select status from public.trainer_pipeline_steps where instructor_id = '22222222-cccc-0000-0000-000000000001' and step = 'initial_test') = 'passed', 'إعادة الاختبار تحدّث الصف (درجة 85 ناجح)');
select t.ok((select count(*) from public.notifications where recipient_id = '11111111-cccc-0000-0000-000000000003') = 2, 'المدرب أُشعر بالرسوب ثم النجاح');

-- ٢) البوابة قبل اكتمال المسار
select t.as_user('11111111-cccc-0000-0000-000000000001');
select t.denied($$update public.instructors set status = 'active' where id = '22222222-cccc-0000-0000-000000000001'$$, 'لا تفعيل قبل اكتمال المسار');
select t.denied($$insert into public.trainer_accreditations (instructor_id, domain, age_band, status, certified_at) values ('22222222-cccc-0000-0000-000000000001', 'psychological', '6-9', 'approved', now())$$, 'لا اعتماد قبل اكتمال المسار');
-- المعفى يُفعَّل بلا مسار
update public.instructors set status = 'active' where id = '22222222-cccc-0000-0000-000000000003';
insert into public.trainer_accreditations (instructor_id, domain, age_band, status, certified_at) values ('22222222-cccc-0000-0000-000000000003', 'psychological', '6-9', 'approved', now());
select t.as_service();
select t.ok((select status::text from public.instructors where id = '22222222-cccc-0000-0000-000000000003') = 'active', 'المدرب السابق يُفعَّل بلا مسار');

-- ٣) إكمال المراحل بالترتيب
select t.as_user('11111111-cccc-0000-0000-000000000001');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'documents', 'passed');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'interview', 'passed', null, 'ممتاز');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'final_test', 'passed', 90)$$, 'لا اختبار نهائي قبل التدريب');
-- بوابة التدريب (الميثاق ووحدة حماية الطفل) تُختبر في trainer_charter.test.sql؛ هنا نستوفيها مباشرة.
select t.as_service();
insert into public.trainer_safeguarding (instructor_id, charter_version, charter_accepted_at, module_completed_at)
values ('22222222-cccc-0000-0000-000000000001', '1.0', now(), now());
select t.as_user('11111111-cccc-0000-0000-000000000001');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'training', 'passed');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'final_test', 'passed', 70);
select t.as_service();
select t.ok((select status::text from public.instructors where id = '22222222-cccc-0000-0000-000000000001') = 'pending_training', 'خمس مراحل: ما زال بانتظار التدريب');
select t.as_user('11111111-cccc-0000-0000-000000000001');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'practice', 'passed', 99, 'الدرجة تُهمل لغير الاختبار');
select t.as_service();
select t.ok((select status::text from public.instructors where id = '22222222-cccc-0000-0000-000000000001') = 'pending_approval', 'اكتمال الست ينقله إلى بانتظار الاعتماد');
select t.ok((select score is null from public.trainer_pipeline_steps where instructor_id = '22222222-cccc-0000-0000-000000000001' and step = 'practice'), 'لا درجة لغير الاختبارين');
select t.ok((select count(*) from public.audit_logs where action = 'trainer_step_recorded') = 7, 'كل تسجيل في التدقيق');

-- ٤) إعادة فتح مرحلة سابقة ممنوعة، وتراجع آخر مرحلة يعيد الحالة
select t.as_user('11111111-cccc-0000-0000-000000000001');
select t.denied($$select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'initial_test', 'pending')$$, 'لا إعادة فتح مرحلة سبقت ناجحة');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'practice', 'failed');
select t.as_service();
select t.ok((select status::text from public.instructors where id = '22222222-cccc-0000-0000-000000000001') = 'pending_training', 'تراجع المسار يعيد الحالة');
select t.as_user('11111111-cccc-0000-0000-000000000001');
select public.record_trainer_step('22222222-cccc-0000-0000-000000000001', 'practice', 'passed');

-- ٥) بعد الاكتمال: الاعتماد والتفعيل مسموحان
insert into public.trainer_accreditations (instructor_id, domain, age_band, status, certified_at) values ('22222222-cccc-0000-0000-000000000001', 'psychological', '6-9', 'approved', now());
update public.instructors set status = 'active' where id = '22222222-cccc-0000-0000-000000000001';
select t.as_service();
select t.ok((select status::text from public.instructors where id = '22222222-cccc-0000-0000-000000000001') = 'active', 'بعد اكتمال المسار يُعتمد ويُفعَّل');

-- ٦) الخصوصية والحراسة
select t.as_user('11111111-cccc-0000-0000-000000000003');
select t.ok((select count(*) from public.trainer_pipeline_steps) = 6, 'المدرب يرى مراحله فقط');
select t.denied($$update public.instructors set pipeline_exempt = true where id = '22222222-cccc-0000-0000-000000000001'$$, 'المدرب لا يعفي نفسه');
select t.denied($$update public.instructors set status = 'suspended' where id = '22222222-cccc-0000-0000-000000000001'$$, 'المدرب لا يغيّر حالته');
update public.trainer_pipeline_steps set status = 'passed';
select t.as_user('11111111-cccc-0000-0000-000000000004');
select t.ok((select count(*) from public.trainer_pipeline_steps) = 0, 'مدرب آخر لا يرى شيئًا');
select t.as_anon();
select t.ok((select count(*) from public.trainer_pipeline_steps) = 0, 'الزائر لا يرى شيئًا');
select t.as_service();
\echo ✅ اكتملت اختبارات مسار اعتماد المدرب
