-- يختبر التقارير الأسبوعية: بداية الأسبوع، حساب المقاييس من الأصل، المسودة والنشر، الخصوصية، عدم تغيّر المنشور.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- بداية الأسبوع (السبت): 2026-11-07 سبت، 2026-11-13 جمعة، 2026-11-14 سبت
select t.ok(public.cairo_week_start(date '2026-11-07') = date '2026-11-07', 'السبت بداية أسبوعه');
select t.ok(public.cairo_week_start(date '2026-11-13') = date '2026-11-07', 'الجمعة آخر أسبوعه');
select t.ok(public.cairo_week_start(date '2026-11-09') = date '2026-11-07', 'الإثنين ضمن أسبوع السبت');
select t.ok(public.cairo_week_start(date '2026-11-14') = date '2026-11-14', 'السبت التالي أسبوع جديد');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000a0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000a0005', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0006', 'sup0@example.test', '{}');
update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000a0003', '00000000-0000-0000-0000-0000000a0004');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000a0005';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a0006';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years')::date),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000a0002', 'طفل ٢', (current_date - interval '8 years')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000a0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000a0004', 'مدرب ٢', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);

insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id, started_at) values
  ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000c0001',
   '00000000-0000-0000-0000-0000000f0012', 'active', '00000000-0000-0000-0000-0000000b0001', now()),
  ('00000000-0000-0000-0000-0000000e0002', '00000000-0000-0000-0000-0000000a0002', '00000000-0000-0000-0000-0000000c0002',
   '00000000-0000-0000-0000-0000000f0012', 'active', '00000000-0000-0000-0000-0000000b0002', now());

-- جلستان في أسبوع 2026-11-07 للطفل ١ (حاضر/غائب) وجلسة خارج الأسبوع
insert into public.sessions (id, enrollment_id, position, program_session_id, instructor_id, scheduled_at, status)
select ('00000000-0000-0000-0000-0000' || v.sid)::uuid, '00000000-0000-0000-0000-0000000e0001', v.pos,
       (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = v.pos),
       '00000000-0000-0000-0000-0000000b0001', v.at::timestamptz, v.st::public.session_status
from (values
  ('00000001', 1, '2026-11-08 15:00:00+02', 'completed'),
  ('00000002', 2, '2026-11-12 15:00:00+02', 'missed_student'),
  ('00000003', 3, '2026-11-16 15:00:00+02', 'scheduled')
) as v(sid, pos, at, st);
insert into public.session_reports (session_id, instructor_id, attendance, objectives_met, participation, summary, home_recommendation) values
  ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000b0001', 'present', 'met', 4, 'جلسة جيدة', 'تمرين المشاعر'),
  ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000b0001', 'absent', null, null, null, null);

-- نقاط وشارة في الأسبوع
insert into public.points_ledger (child_id, points, source_type, source_id, created_at) values
  ('00000000-0000-0000-0000-0000000c0001', 20, 'session_completed', 's1', '2026-11-08 16:00:00+02'),
  ('00000000-0000-0000-0000-0000000c0001', 10, 'daily_challenge', 'x1', '2026-11-20 16:00:00+02');
insert into public.badges (id, code, name, rule) values
  ('00000000-0000-0000-0000-00000000ba01', 'first', 'البداية', '{"type":"challenges_completed","count":1}');
insert into public.child_badges (child_id, badge_id, awarded_at) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-00000000ba01', '2026-11-09 10:00:00+02');

-- ١) التوليد
select t.ok(public.generate_weekly_reports(date '2026-11-10') = 1, 'تقرير واحد فقط (الطفل ٢ بلا نشاط)');
select t.ok((select count(*) from public.weekly_reports) = 1 and (select week_start from public.weekly_reports) = date '2026-11-07', 'الأسبوع يبدأ السبت');
select t.ok((select (metrics ->> 'sessions_total')::int = 2 and (metrics ->> 'sessions_present')::int = 1 and (metrics ->> 'sessions_absent')::int = 1 from public.weekly_reports), 'جلستان: حاضر وغائب (الثالثة خارج الأسبوع)');
select t.ok((select (metrics ->> 'objectives_met')::int = 1 and (metrics ->> 'participation_avg')::numeric = 4 from public.weekly_reports), 'الإنجاز والمشاركة من تقرير الجلسة');
select t.ok((select (metrics ->> 'points_earned')::int = 20 from public.weekly_reports), 'نقاط الأسبوع فقط');
select t.ok((select metrics -> 'badges' = '["البداية"]'::jsonb from public.weekly_reports), 'شارة الأسبوع');
select t.ok((select metrics -> 'sessions' -> 0 ->> 'title' = 'جلسة 1' from public.weekly_reports), 'عنوان الجلسة محفوظ لقطةً');
select t.ok((select status = 'draft' and instructor_id = '00000000-0000-0000-0000-0000000b0001' from public.weekly_reports), 'تبدأ مسودة بمدرب الاشتراك');

-- إعادة التوليد تحدّث المسودة ولا تكرّر
insert into public.points_ledger (child_id, points, source_type, source_id, created_at)
  values ('00000000-0000-0000-0000-0000000c0001', 5, 'session_feedback', 's1', '2026-11-08 17:00:00+02');
select public.generate_weekly_reports(date '2026-11-12');
select t.ok((select count(*) from public.weekly_reports) = 1 and (select (metrics ->> 'points_earned')::int = 25 from public.weekly_reports), 'المسودة تتحدّث ولا تتكرر');

-- ٢) الإتاحة قبل النشر
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.weekly_reports) = 0, 'ولي الأمر لا يرى المسودة');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.weekly_reports) = 1, 'المدرب المسند يرى المسودة');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.weekly_reports) = 0, 'مدرب آخر لا يراها');
select t.denied($$select public.publish_weekly_report((select id from public.weekly_reports), 'x')$$, 'مدرب آخر لا ينشر (لا يرى التقرير)');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.weekly_reports) = 0, 'مشرف بلا صلاحية لا يرى');
select t.as_anon();
select t.denied($$select public.generate_weekly_reports(date '2026-11-10')$$, 'الزائر لا يولّد');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.generate_weekly_reports(date '2026-11-10')$$, 'ولي الأمر لا يولّد');
select t.denied($$select public.publish_weekly_report((select id from public.weekly_reports), 'x')$$, 'ولي الأمر لا ينشر');

-- ٣) النشر
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.publish_weekly_report((select id from public.weekly_reports), 'أحسن، واصلوا التمرين');
select t.ok((select status = 'published' and coach_note like 'أحسن%' and published_by = '00000000-0000-0000-0000-0000000a0003' from public.weekly_reports), 'نشر المدرب مع توصيته');
select t.denied($$select public.publish_weekly_report((select id from public.weekly_reports), 'x')$$, 'لا نشر مرتين');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0001' and link = '/account/reports') = 1, 'ولي الأمر يُبلَّغ');

select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.weekly_reports) = 1, 'ولي الأمر يرى المنشور');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.ok((select count(*) from public.weekly_reports) = 0, 'ولي أمر آخر لا يراه');

-- ٤) المنشور لا يتغير بإعادة التوليد
select t.as_service();
insert into public.points_ledger (child_id, points, source_type, source_id, created_at)
  values ('00000000-0000-0000-0000-0000000c0001', 7, 'manual', 'm1', '2026-11-09 12:00:00+02');
select public.generate_weekly_reports(date '2026-11-10');
select t.ok((select (metrics ->> 'points_earned')::int = 25 from public.weekly_reports), 'المنشور لقطة ثابتة');

-- ٥) نشر الإدارة لتقرير أسبوع آخر
insert into public.sessions (id, enrollment_id, position, program_session_id, instructor_id, scheduled_at, status)
  values ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000e0002', 1,
          (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 1),
          '00000000-0000-0000-0000-0000000b0002', '2026-11-17 15:00:00+02', 'completed');
select public.generate_weekly_reports(date '2026-11-18');
select t.ok((select count(*) from public.weekly_reports where child_id = '00000000-0000-0000-0000-0000000c0002') = 1, 'تقرير الطفل ٢ في أسبوعه');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.publish_weekly_report((select id from public.weekly_reports where child_id = '00000000-0000-0000-0000-0000000c0002'), null);
select t.ok((select status = 'published' and coach_note is null from public.weekly_reports where child_id = '00000000-0000-0000-0000-0000000c0002'), 'الإدارة تنشر بلا توصية');

select t.as_service();
\echo ✅ اكتملت اختبارات التقارير الأسبوعية
