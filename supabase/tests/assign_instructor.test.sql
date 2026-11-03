-- يختبر تعيين المدرب: الصلاحية، الاعتماد، وانعكاسه على الجلسات والإشعارات.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('11111111-aaaa-0000-0000-000000000001', 'boss@example.test'),
  ('11111111-aaaa-0000-0000-000000000002', 'g@example.test'),
  ('11111111-aaaa-0000-0000-000000000003', 'trainer@example.test'),
  ('11111111-aaaa-0000-0000-000000000004', 'trainer2@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-aaaa-0000-0000-000000000001';
update public.user_profiles set role = 'instructor' where id in ('11111111-aaaa-0000-0000-000000000003', '11111111-aaaa-0000-0000-000000000004');
insert into public.instructors (id, user_id, display_name, status) values
  ('22222222-aaaa-0000-0000-000000000001', '11111111-aaaa-0000-0000-000000000003', 'مدرب معتمد', 'active'),
  ('22222222-aaaa-0000-0000-000000000002', '11111111-aaaa-0000-0000-000000000004', 'مدرب بلا اعتماد', 'active');
insert into public.trainer_accreditations (instructor_id, domain, age_band, status, certified_at) values
  ('22222222-aaaa-0000-0000-000000000001', 'psychological', '6-9', 'approved', now()),
  ('22222222-aaaa-0000-0000-000000000001', 'social', '6-9', 'approved', now());

update public.program_sessions set status = 'approved', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('33333333-aaaa-0000-0000-000000000001', '11111111-aaaa-0000-0000-000000000002', 'طفل', (current_date - interval '8 years 1 month')::date);
insert into public.enrollments (id, guardian_id, child_id, plan_id, preferred_slot)
select '44444444-aaaa-0000-0000-000000000001', '11111111-aaaa-0000-0000-000000000002', '33333333-aaaa-0000-0000-000000000001', id, '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
-- اشتراك لم يُدفع بعد: لا تعيين
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000001');
  begin
    perform public.assign_instructor('44444444-aaaa-0000-0000-000000000001', '22222222-aaaa-0000-0000-000000000001');
    raise exception 'FAIL: عُيّن مدرب لاشتراك غير نشط';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا تعيين لاشتراك غير نشط';
  end;
end $$;

update public.enrollments set status = 'active' where id = '44444444-aaaa-0000-0000-000000000001';
select t.ok((select count(*) from public.sessions where enrollment_id = '44444444-aaaa-0000-0000-000000000001') = 12, 'الجلسات وُلِّدت عند التفعيل');
select t.ok((select count(*) from public.sessions where enrollment_id = '44444444-aaaa-0000-0000-000000000001' and instructor_id is null) = 12, 'بلا مدرب قبل التعيين');

-- ولي الأمر لا يعيّن
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000002');
  begin
    perform public.assign_instructor('44444444-aaaa-0000-0000-000000000001', '22222222-aaaa-0000-0000-000000000001');
    raise exception 'FAIL: ولي أمر عيّن مدربًا';
  exception when insufficient_privilege then perform t.as_service(); raise notice 'ok - ولي الأمر لا يعيّن مدربًا';
  end;
end $$;
-- مدرب غير معتمد
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000001');
  begin
    perform public.assign_instructor('44444444-aaaa-0000-0000-000000000001', '22222222-aaaa-0000-0000-000000000002');
    raise exception 'FAIL: عُيّن مدرب غير معتمد';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا تعيين لمدرب غير معتمد للمجالين';
  end;
end $$;

-- تعيين صحيح
select t.as_user('11111111-aaaa-0000-0000-000000000001');
select public.assign_instructor('44444444-aaaa-0000-0000-000000000001', '22222222-aaaa-0000-0000-000000000001');
select t.as_service();
select t.ok((select instructor_id from public.enrollments where id = '44444444-aaaa-0000-0000-000000000001') = '22222222-aaaa-0000-0000-000000000001', 'المدرب عُيّن في الاشتراك');
select t.ok((select count(*) from public.sessions where enrollment_id = '44444444-aaaa-0000-0000-000000000001' and instructor_id = '22222222-aaaa-0000-0000-000000000001') = 12, 'انعكس على كل الجلسات');
select t.ok((select count(*) from public.sessions where enrollment_id = '44444444-aaaa-0000-0000-000000000001' and status = 'scheduled') = 12, 'الجلسات المعلّقة صارت مجدولة');
select t.ok((select count(*) from public.notifications where recipient_id = '11111111-aaaa-0000-0000-000000000003') = 1
        and (select count(*) from public.notifications where recipient_id = '11111111-aaaa-0000-0000-000000000002' and title = 'تم تعيين المدرب') = 1, 'المدرب وولي الأمر أُشعرا');

-- المدرب يرى جلساته وطفله فقط
select t.as_user('11111111-aaaa-0000-0000-000000000003');
select t.ok((select count(*) from public.sessions) = 12, 'المدرب يرى جلسات اشتراكه');
select t.ok((select count(*) from public.child_profiles) = 1, 'المدرب يرى طفله المكلَّف');
select t.as_user('11111111-aaaa-0000-0000-000000000004');
select t.ok((select count(*) from public.sessions) = 0 and (select count(*) from public.child_profiles) = 0, 'مدرب آخر لا يرى شيئًا');
select t.as_service();
\echo ✅ اكتملت اختبارات تعيين المدرب

-- ترقية مستخدم إلى مدرب
insert into auth.users (id, email) values
  ('11111111-aaaa-0000-0000-000000000005', 'newtrainer@example.test'),
  ('11111111-aaaa-0000-0000-000000000006', 'other@example.test');
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000006');
  begin
    perform public.promote_to_instructor('11111111-aaaa-0000-0000-000000000005', 'س');
    raise exception 'FAIL: مستخدم عادي رقّى غيره';
  exception when insufficient_privilege then perform t.as_service(); raise notice 'ok - مستخدم عادي لا يرقّي';
  end;
end $$;
select t.as_user('11111111-aaaa-0000-0000-000000000001');
select public.promote_to_instructor('11111111-aaaa-0000-0000-000000000005', 'مدرب جديد');
select t.as_service();
select t.ok((select role::text from public.user_profiles where id = '11111111-aaaa-0000-0000-000000000005') = 'instructor'
        and (select status::text from public.instructors where user_id = '11111111-aaaa-0000-0000-000000000005') = 'pending_training', 'الترقية: الدور مدرب وحالته pending_training');
select t.ok((select count(*) from public.audit_logs where action = 'promote_to_instructor') = 1, 'الترقية سُجّلت');
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000001');
  begin
    perform public.promote_to_instructor('11111111-aaaa-0000-0000-000000000002', 'ولي أمر له ابن');
    raise exception 'FAIL: رُقّي ولي أمر له أبناء';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا ترقية لولي أمر له أبناء أو اشتراكات';
  end;
end $$;
do $$ begin
  perform t.as_user('11111111-aaaa-0000-0000-000000000001');
  begin
    perform public.promote_to_instructor('11111111-aaaa-0000-0000-000000000005', 'مرة ثانية');
    raise exception 'FAIL: رُقّي مدرب مرتين';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا ترقية لغير ولي الأمر';
  end;
end $$;
\echo ✅ اختبارات الترقية
