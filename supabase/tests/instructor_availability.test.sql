-- يختبر: قالب جدول التوافر (يُفحص في القاعدة)، واقتراح المدربين (الموعد/التعارض/السعة/الصلاحية).
\set ON_ERROR_STOP on
\set QUIET on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('11111111-bbbb-0000-0000-000000000001', 'boss@example.test'),
  ('11111111-bbbb-0000-0000-000000000002', 'g@example.test'),
  ('11111111-bbbb-0000-0000-000000000003', 'ta@example.test'),
  ('11111111-bbbb-0000-0000-000000000004', 'tb@example.test'),
  ('11111111-bbbb-0000-0000-000000000005', 'tc@example.test'),
  ('11111111-bbbb-0000-0000-000000000006', 'td@example.test'),
  ('11111111-bbbb-0000-0000-000000000007', 'te@example.test'),
  ('11111111-bbbb-0000-0000-000000000008', 'plain@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-bbbb-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '11111111-bbbb-0000-0000-000000000008';
update public.user_profiles set role = 'instructor' where id in (
  '11111111-bbbb-0000-0000-000000000003', '11111111-bbbb-0000-0000-000000000004',
  '11111111-bbbb-0000-0000-000000000005', '11111111-bbbb-0000-0000-000000000006',
  '11111111-bbbb-0000-0000-000000000007');
-- أ: يناسب السبت 17:00 وله اشتراك قائم يشغل السبت 17:00. ب: يناسب. ج: جدوله في يوم آخر. د: بلا جدول. هـ: غير معتمد.
insert into public.instructors (id, user_id, display_name, status) values
  ('22222222-bbbb-0000-0000-000000000001', '11111111-bbbb-0000-0000-000000000003', 'أ مشغول', 'active'),
  ('22222222-bbbb-0000-0000-000000000002', '11111111-bbbb-0000-0000-000000000004', 'ب مناسب', 'active'),
  ('22222222-bbbb-0000-0000-000000000003', '11111111-bbbb-0000-0000-000000000005', 'ج يوم آخر', 'active'),
  ('22222222-bbbb-0000-0000-000000000004', '11111111-bbbb-0000-0000-000000000006', 'د بلا جدول', 'active'),
  ('22222222-bbbb-0000-0000-000000000005', '11111111-bbbb-0000-0000-000000000007', 'هـ غير معتمد', 'active');
insert into public.trainer_accreditations (instructor_id, domain, age_band, status, certified_at)
select i, d, '6-9', 'approved', now()
  from unnest(array['22222222-bbbb-0000-0000-000000000001', '22222222-bbbb-0000-0000-000000000002',
                    '22222222-bbbb-0000-0000-000000000003', '22222222-bbbb-0000-0000-000000000004']::uuid[]) i,
       unnest(array['psychological', 'social']::public.content_domain[]) d;

-- ١) قالب الجدول
select t.as_user('11111111-bbbb-0000-0000-000000000003');
update public.instructors set weekly_schedule = '[{"day":6,"from":"16:00","to":"19:00"}]'::jsonb
  where id = '22222222-bbbb-0000-0000-000000000001';
select t.ok((select weekly_schedule -> 0 ->> 'from' from public.instructors where id = '22222222-bbbb-0000-0000-000000000001') = '16:00', 'المدرب يحدّث جدوله');
select t.denied($$update public.instructors set weekly_schedule = '[{"day":8,"from":"16:00","to":"19:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'يوم خارج 1–7');
select t.denied($$update public.instructors set weekly_schedule = '[{"day":6,"from":"19:00","to":"16:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'من بعد إلى');
select t.denied($$update public.instructors set weekly_schedule = '[{"day":6,"from":"16:00","to":"16:30"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'نافذة أقصر من الجلسة');
select t.denied($$update public.instructors set weekly_schedule = '[{"day":6,"from":"16:00","to":"18:00"},{"day":6,"from":"17:00","to":"19:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'تداخل في اليوم الواحد');
select t.denied($$update public.instructors set weekly_schedule = '{"day":6}'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'ليس مصفوفة');
select t.denied($$update public.instructors set weekly_schedule = '[{"day":6,"from":"25:00","to":"26:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000001'$$, 'وقت غير صالح');
select t.denied($$update public.instructors set status = 'suspended' where id = '22222222-bbbb-0000-0000-000000000001'$$, 'المدرب لا يغيّر حالته');
-- مدرب لا يعدّل جدول غيره (RLS: لا صفوف)
update public.instructors set weekly_schedule = '[{"day":1,"from":"10:00","to":"12:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000002';
select t.as_service();
select t.ok((select weekly_schedule = '[]'::jsonb from public.instructors where id = '22222222-bbbb-0000-0000-000000000002'), 'لا يعدّل جدول مدرب آخر');
update public.instructors set weekly_schedule = '[{"day":6,"from":"16:00","to":"18:00"},{"day":3,"from":"10:00","to":"12:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000002';
update public.instructors set weekly_schedule = '[{"day":1,"from":"10:00","to":"12:00"}]'::jsonb where id = '22222222-bbbb-0000-0000-000000000003';
select t.ok(public.is_valid_weekly_schedule('[]'::jsonb), 'الجدول الفارغ صالح');
select t.ok(public.is_valid_weekly_schedule('[{"day":6,"from":"16:00","to":"16:40"}]'::jsonb), 'نافذة بقدر الجلسة تمامًا صالحة');

-- ٢) اقتراح المدربين
update public.program_sessions set status = 'approved', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('33333333-bbbb-0000-0000-000000000001', '11111111-bbbb-0000-0000-000000000002', 'طفل 1', (current_date - interval '8 years 1 month')::date),
  ('33333333-bbbb-0000-0000-000000000002', '11111111-bbbb-0000-0000-000000000002', 'طفل 2', (current_date - interval '8 years 2 month')::date);
insert into public.enrollments (id, guardian_id, child_id, plan_id, preferred_slot)
select '44444444-bbbb-0000-0000-000000000001', '11111111-bbbb-0000-0000-000000000002', '33333333-bbbb-0000-0000-000000000001', id, '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
insert into public.enrollments (id, guardian_id, child_id, plan_id, preferred_slot)
select '44444444-bbbb-0000-0000-000000000002', '11111111-bbbb-0000-0000-000000000002', '33333333-bbbb-0000-0000-000000000002', id, '{"day":6,"time":"17:20"}'::jsonb
  from public.program_plans where sessions_count = 12;
update public.enrollments set status = 'active' where id = '44444444-bbbb-0000-0000-000000000001';
select t.as_user('11111111-bbbb-0000-0000-000000000001');
select public.assign_instructor('44444444-bbbb-0000-0000-000000000001', '22222222-bbbb-0000-0000-000000000001');

-- الاشتراك الثاني: السبت 17:20
select t.ok((select count(*) from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002')) = 4, 'أربعة معتمدون فقط (غير المعتمد مستبعد)');
select t.ok((select instructor_id from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') limit 1) = '22222222-bbbb-0000-0000-000000000002', 'الأنسب أولًا: ب (داخل أوقاته وبلا تعارض)');
select t.ok((select slot_status from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000001') = 'fits'
        and (select has_conflict from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000001'), 'أ: داخل أوقاته لكن يتعارض مع جلسته القائمة');
select t.ok((select slot_status from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000003') = 'outside', 'ج: الموعد خارج أوقاته');
select t.ok((select slot_status from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000004') = 'no_schedule', 'د: لم يحدد جدولًا');
select t.ok((select month_load from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000001') between 4 and 5, 'حمل أ: جلسات الشهر القادم من اشتراكه');
select t.ok((select not has_conflict from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000002'), 'ب بلا تعارض');

-- السعة: ٧٧ جلسة مفتوحة في الشهر تتجاوز الحد مع ٤ جديدة
select t.as_service();
insert into public.sessions (enrollment_id, position, instructor_id, scheduled_at, status)
select '44444444-bbbb-0000-0000-000000000001', 100 + n, '22222222-bbbb-0000-0000-000000000002',
       now() + (n || ' hours')::interval + interval '1 hour', 'scheduled'
  from generate_series(1, 77) n;
select t.as_user('11111111-bbbb-0000-0000-000000000001');
select t.ok((select not load_ok from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') where instructor_id = '22222222-bbbb-0000-0000-000000000002'), 'ب فوق السعة الشهرية');
select t.ok((select instructor_id from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002') limit 1) <> '22222222-bbbb-0000-0000-000000000002', 'المحمَّل فوق السعة لا يتصدّر');

-- الصلاحية
select t.as_user('11111111-bbbb-0000-0000-000000000002');
select t.denied($$select * from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002')$$, 'ولي الأمر لا يطلب الاقتراح');
select t.as_user('11111111-bbbb-0000-0000-000000000008');
select t.denied($$select * from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002')$$, 'مشرف بلا صلاحية التسجيلات');
select t.as_anon();
select t.denied($$select * from public.suggest_instructors('44444444-bbbb-0000-0000-000000000002')$$, 'الزائر لا يطلب الاقتراح');
select t.as_service();
\echo ✅ اكتملت اختبارات توافر المدرب
