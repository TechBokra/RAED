-- اختبارات: تذكير الجلسات (ثلاثة مستلمين، بلا تكرار، إعادة الضبط عند تغيير الموعد، الاستبعاد، الصلاحيات).
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000a0007', 'kid@students.test', '{}');
update public.user_profiles set role = 'instructor' where id = '00000000-0000-0000-0000-0000000a0003';
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000a0007';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'سلمى أحمد علي', (current_date - interval '7 years 3 months')::date, '00000000-0000-0000-0000-0000000a0007');
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000a0003', 'مدرب ١', 'active');
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);

insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id)
values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000a0001',
        '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012', 'active',
        '00000000-0000-0000-0000-0000000b0001');

-- ١) قريبة (بعد ساعتين) ٢) بعيدة (بعد ٣ أيام) ٣) فائتة ٤) ملغاة قريبة
insert into public.sessions (enrollment_id, position, instructor_id, scheduled_at, status) values
  ('00000000-0000-0000-0000-0000000e0001', 1, '00000000-0000-0000-0000-0000000b0001', now() + interval '2 hours', 'scheduled'),
  ('00000000-0000-0000-0000-0000000e0001', 2, '00000000-0000-0000-0000-0000000b0001', now() + interval '3 days', 'scheduled'),
  ('00000000-0000-0000-0000-0000000e0001', 3, '00000000-0000-0000-0000-0000000b0001', now() + interval '3 hours', 'cancelled');

select t.ok(public.send_session_reminders() = 1, 'تذكير واحد فقط: القريبة المثبتة (لا البعيدة ولا الملغاة)');
select t.ok((select count(*) from public.notifications where title like '%جلس%' and (title like 'تذكير%' or title = 'جلستك قريبة')) = 3,
            'ثلاثة إشعارات: ولي الأمر والطفل والمدرب');
select t.ok(exists (select 1 from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0003' and message like '%سلمى %' and message not like '%أحمد%'),
            'المدرب يرى الاسم الأول فقط');
select t.ok(exists (select 1 from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0001' and link = '/account/sessions'),
            'رابط ولي الأمر إلى صفحة الجلسات');
select t.ok(public.send_session_reminders() = 0, 'استدعاء ثانٍ: لا تكرار');

-- تغيير الموعد يعيد ضبط التذكير
update public.sessions set scheduled_at = now() + interval '5 hours' where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1;
select t.ok((select reminder_sent_at is null from public.sessions where position = 1), 'تغيير الموعد يمسح علامة التذكير');
select t.ok(public.send_session_reminders() = 1, 'يُرسل تذكير جديد بعد تغيير الموعد');

-- اشتراك غير فعّال لا يُذكَّر
update public.sessions set reminder_sent_at = null, scheduled_at = now() + interval '1 hour' where position = 1;
update public.enrollments set status = 'paused' where id = '00000000-0000-0000-0000-0000000e0001';
select t.ok(public.send_session_reminders() = 0, 'اشتراك موقوف: لا تذكير');

-- الصلاحيات: للخدمة فقط
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.send_session_reminders()$$, 'ولي الأمر لا يستدعي الدالة');
select t.as_anon();
select t.denied($$select public.send_session_reminders()$$, 'الزائر لا يستدعي الدالة');
select t.as_service();
