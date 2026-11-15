-- اختبارات: البرامج والخطط والتسجيلات وتوليد الجلسات والتقارير.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- ── مستخدمون ────────────────────────────────────────────────
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000e0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000e0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000e0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000e0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000e0005', 'sup@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000e0006', 'sup0@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000e0007', 'kid@students.test', '{}');

update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000e0003', '00000000-0000-0000-0000-0000000e0004');
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000e0007';

insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000a0a1', 'مالية', array['canConfirmPayments', 'canManageEnrollments']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000a0a1'
  where id = '00000000-0000-0000-0000-0000000e0005';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000e0006';

-- ── أطفال (تواريخ ميلاد نسبية: لا تتقادم) ─────────────────────
insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000e0001', 'طفل ١',
    (current_date - interval '7 years 3 months')::date, '00000000-0000-0000-0000-0000000e0007'),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000e0002', 'طفل ٢',
    (current_date - interval '7 years 3 months')::date, null),
  ('00000000-0000-0000-0000-0000000c0003', '00000000-0000-0000-0000-0000000e0001', 'مراهق',
    (current_date - interval '14 years 3 months')::date, null);

-- ── مدربون واعتمادات ────────────────────────────────────────
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000e0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000e0004', 'مدرب ٢', 'active');
insert into public.trainer_accreditations (instructor_id, domain, age_band, status) values
  ('00000000-0000-0000-0000-0000000b0001', 'psychological', '6-9', 'approved'),
  ('00000000-0000-0000-0000-0000000b0001', 'social', '6-9', 'approved'),
  ('00000000-0000-0000-0000-0000000b0002', 'psychological', '6-9', 'approved');

-- ── برنامج + 12 جلسة منهج معتمدة (بيانات اختبار فقط) ────────────
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n,
       case when n <= 6 then 'psychological' else 'social' end::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now()
from generate_series(1, 12) n;

-- ── الخطط: لا تُفعَّل خطة 36 والمنهج المعتمد 12 فقط ─────────────
select t.denied($q$ insert into public.program_plans (program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000d0001', 'خطة 36', 36, 9, 100, true) $q$,
  'لا تُفعَّل خطة جلساتها أكثر من المنهج المعتمد');
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0036', '00000000-0000-0000-0000-0000000d0001', 'خطة 36 (غير مفعّلة)', 36, 9, 100, false);

-- ── الفئات العمرية ───────────────────────────────────────────
select t.ok(public.age_band_for((current_date - interval '5 years 11 months')::date) is null, 'عمر 5 → لا فئة');
select t.ok(public.age_band_for((current_date - interval '6 years')::date) = '6-9', 'عمر 6 → 6-9');
select t.ok(public.age_band_for((current_date - interval '9 years 11 months')::date) = '6-9', 'عمر 9 → 6-9');
select t.ok(public.age_band_for((current_date - interval '10 years')::date) = '10-12', 'عمر 10 → 10-12');
select t.ok(public.age_band_for((current_date - interval '13 years')::date) = '13-15', 'عمر 13 → 13-15');
select t.ok(public.age_band_for((current_date - interval '16 years')::date) = '16-18', 'عمر 16 → 16-18');
select t.ok(public.age_band_for((current_date - interval '18 years 11 months')::date) = '16-18', 'عمر 18 → 16-18');
select t.ok(public.age_band_for((current_date - interval '19 years')::date) is null, 'عمر 19 → لا فئة');

-- ── العرض العام (زائر) ──────────────────────────────────────
select t.as_anon();
select t.ok((select count(*) from public.programs) = 1, 'الزائر يرى البرنامج النشط');
select t.ok((select count(*) from public.program_plans) = 1, 'الزائر يرى الخطة النشطة فقط');
select t.ok((select count(*) from public.program_sessions) = 0, 'الزائر لا يرى المنهج');
select t.denied($$select count(*) from public.instructors$$, 'الزائر لا يقرأ جدول المدربين مباشرة (يمرّ عبر public_trainers)');

-- ── ولي الأمر ١: التسجيل ────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0001');

insert into public.enrollments (id, guardian_id, child_id, plan_id, status, amount, instructor_id, discount_amount)
values ('00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000e0001',
        '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012',
        'active', 1, '00000000-0000-0000-0000-0000000b0001', 999);
select t.ok((select status from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') = 'pending_payment',
  'الحالة تُفرض pending_payment مهما أرسل العميل');
select t.ok((select amount from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') = 1000,
  'المبلغ يُحسب من الخطة لا من العميل');
select t.ok((select instructor_id from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') is null,
  'ولي الأمر لا يعيّن المدرب');
select t.ok((select discount_amount from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') = 0,
  'ولي الأمر لا يضع خصمًا');

select t.denied($q$ insert into public.enrollments (guardian_id, child_id, plan_id)
  values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000f0012') $q$,
  'لا يسجّل طفل ولي أمر آخر');
select t.denied($q$ insert into public.enrollments (guardian_id, child_id, plan_id)
  values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000c0003', '00000000-0000-0000-0000-0000000f0012') $q$,
  'عمر الطفل لا يناسب فئة البرنامج');
select t.denied($q$ insert into public.enrollments (guardian_id, child_id, plan_id)
  values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012') $q$,
  'لا تسجيل مفتوح مكرر لنفس الطفل والخطة');
select t.denied($q$ insert into public.enrollments (guardian_id, child_id, plan_id)
  values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0036') $q$,
  'الخطة غير المفعّلة غير متاحة');

-- تعديلات ممنوعة
select t.denied($q$ update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'ولي الأمر لا يفعّل تسجيله بنفسه');
select t.denied($q$ update public.enrollments set amount = 1 where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'ولي الأمر لا يغيّر المبلغ');
select t.denied($q$ update public.enrollments set instructor_id = '00000000-0000-0000-0000-0000000b0001' where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'ولي الأمر لا يعيّن مدربًا');
select t.denied($q$ update public.enrollments set status = 'awaiting_verification' where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'لا انتقال لـawaiting_verification بدون إيصال');

-- موعد مفضّل + إيصال
update public.enrollments
   set preferred_slot = '{"day": 2, "time": "17:00"}'::jsonb
 where id = '00000000-0000-0000-0000-0000000a0001';
select t.denied($q$ update public.enrollments
   set payment_method = 'instapay', receipt_path = 'receipts/test.jpg', status = 'awaiting_verification'
 where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'الإيصال لا يُسجَّل بتعديل مباشر من ولي الأمر (يمر عبر submit_payment_receipt فقط)');
-- المسار الصحيح (الدالة تتحقق من المسار ووجود الملف) يُختبر في payment_receipts.test.sql؛ هنا نثبّت الحالة من الخادم.
select t.as_service();
update public.enrollments
   set payment_method = 'instapay', receipt_path = 'receipts/test.jpg', status = 'awaiting_verification'
 where id = '00000000-0000-0000-0000-0000000a0001';
select t.as_user('00000000-0000-0000-0000-0000000e0001');
select t.ok((select status from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') = 'awaiting_verification',
  'رفع الإيصال ينقل إلى بانتظار التأكيد');
select t.ok((select count(*) from public.sessions) = 0, 'لا جلسات قبل تأكيد الدفع');

-- ── ولي أمر آخر لا يرى شيئًا ─────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0002');
select t.ok((select count(*) from public.enrollments) = 0, 'ولي أمر آخر لا يرى التسجيل');

-- ── إداري بلا صلاحية لا يؤكد ─────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0006');
update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000a0001';
select t.as_service();
select t.ok((select status from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') = 'awaiting_verification',
  'إداري بلا canConfirmPayments لا يفعّل (لا صفوف متأثرة)');

-- ── إداري مخوَّل ─────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0005');
select t.denied($q$ update public.enrollments set instructor_id = '00000000-0000-0000-0000-0000000b0002' where id = '00000000-0000-0000-0000-0000000a0001' $q$,
  'لا يُعيَّن مدرب غير معتمد لكل مجالات البرنامج');
update public.enrollments set instructor_id = '00000000-0000-0000-0000-0000000b0001'
 where id = '00000000-0000-0000-0000-0000000a0001';
update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000a0001';

select t.as_service();
select t.ok((select count(*) from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000a0001') = 12,
  'التفعيل يولّد 12 جلسة');
select t.ok((select count(distinct position) from public.sessions) = 12 and (select min(position) from public.sessions) = 1 and (select max(position) from public.sessions) = 12,
  'الترتيب 1..12 بلا فجوات');
select t.ok((select count(*) from public.sessions where program_session_id is null) = 0, 'كل جلسة مرتبطة بجلسة منهج');
select t.ok((select count(*) from public.sessions s join public.program_sessions ps on ps.id = s.program_session_id where ps.position = s.position) = 12,
  'ربط المنهج بالترتيب');
select t.ok((select count(*) from public.sessions where status = 'pending') = 12, 'الحالة pending (مُحتسَب لا مثبَّت)');
select t.ok((select count(*) from public.sessions where instructor_id = '00000000-0000-0000-0000-0000000b0001') = 12, 'كل الجلسات للمدرب المعيَّن');
select t.ok((select count(*) from public.sessions where (scheduled_at at time zone 'Africa/Cairo')::time = time '17:00'
                and extract(isodow from (scheduled_at at time zone 'Africa/Cairo')) = 2) = 12,
  'كل الجلسات يوم الثلاثاء 17:00 بتوقيت القاهرة');
select t.ok((select min(scheduled_at) from public.sessions) >= now() + interval '24 hours', 'أول جلسة بعد 24 ساعة على الأقل');
select t.ok((select count(*) from (select (scheduled_at at time zone 'Africa/Cairo')::date - lag((scheduled_at at time zone 'Africa/Cairo')::date) over (order by position) as d from public.sessions) x where d = 7) = 11,
  'فاصل أسبوع بين كل جلستين متتاليتين (بالتاريخ المحلي)');
select t.ok((select started_at from public.enrollments where id = '00000000-0000-0000-0000-0000000a0001') is not null, 'يُسجَّل تاريخ البدء');
-- الحساب المحلي لكل جلسة يتبع التوقيت الصيفي (يعتمد على tzdata في خادم قاعدة البيانات).
select t.ok(
  (((date '2027-04-20' + time '17:00') at time zone 'Africa/Cairo') at time zone 'UTC')::time = time '15:00'
  and (((date '2027-05-04' + time '17:00') at time zone 'Africa/Cairo') at time zone 'UTC')::time = time '14:00',
  'تعبير الموعد المحلي يتبع التوقيت الصيفي (17:00 القاهرة = 15:00 UTC شتاءً و14:00 UTC صيفًا)');
select t.ok(public.generate_enrollment_sessions('00000000-0000-0000-0000-0000000a0001') = 0, 'التوليد آمن للتكرار (لا يولّد مرتين)');

-- ── رؤية الجلسات ─────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0001');
select t.ok((select count(*) from public.sessions) = 12, 'ولي الأمر يرى جلسات طفله');
select t.ok((select count(*) from public.program_sessions) = 0, 'ولي الأمر لا يرى المنهج');
update public.sessions set status = 'completed';
select t.ok((select count(*) from public.sessions where status = 'completed') = 0, 'ولي الأمر لا يعدّل الجلسات');

select t.as_user('00000000-0000-0000-0000-0000000e0007');
select t.ok((select count(*) from public.sessions) = 12, 'الطالب يرى جلساته');
select t.ok((select count(*) from public.enrollments) = 1, 'الطالب يرى تسجيله');
update public.enrollments set receipt_path = 'x';
select t.ok((select receipt_path from public.enrollments limit 1) = 'receipts/test.jpg', 'الطالب لا يعدّل التسجيل');

select t.as_user('00000000-0000-0000-0000-0000000e0002');
select t.ok((select count(*) from public.sessions) = 0, 'ولي أمر آخر لا يرى الجلسات');

select t.as_user('00000000-0000-0000-0000-0000000e0004');
select t.ok((select count(*) from public.sessions) = 0, 'مدرب آخر لا يرى الجلسات');
select t.ok((select count(*) from public.child_profiles where id = '00000000-0000-0000-0000-0000000c0001') = 0, 'مدرب آخر لا يرى بيانات الطفل');

select t.as_user('00000000-0000-0000-0000-0000000e0003');
select t.ok((select count(*) from public.sessions) = 12, 'المدرب يرى جلساته');
select t.ok((select count(*) from public.child_profiles where id = '00000000-0000-0000-0000-0000000c0001') = 1, 'المدرب يرى بيانات طفله');
select t.ok((select count(*) from public.child_profiles where id = '00000000-0000-0000-0000-0000000c0002') = 0, 'المدرب لا يرى أطفال غيره');
select t.ok((select count(*) from public.program_sessions) = 12, 'المدرب يرى المنهج');
select t.denied($q$ update public.instructors set status = 'suspended' where user_id = '00000000-0000-0000-0000-0000000e0003' $q$,
  'المدرب لا يغيّر حالته');

-- ── تقارير الجلسات ──────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000e0004');
select t.denied($q$ select public.submit_session_report((select id from public.sessions limit 1), 'present', 'met', 4::smallint) $q$,
  'مدرب آخر لا يكتب تقريرًا');

select t.as_user('00000000-0000-0000-0000-0000000e0003');
select t.denied($q$ select public.submit_session_report((select id from public.sessions where position = 1), 'present', 'met', 4::smallint) $q$,
  'لا تقرير قبل موعد الجلسة');

select t.as_service();
update public.sessions set scheduled_at = now() - interval '2 hours' where position in (1, 2, 3);

select t.as_user('00000000-0000-0000-0000-0000000e0003');
select t.denied($q$ select public.submit_session_report((select id from public.sessions where position = 1), 'present') $q$,
  'تقرير حضور بلا تقييم المشاركة والإنجاز مرفوض');
select public.submit_session_report((select id from public.sessions where position = 1), 'present', 'met', 4::smallint, 'ملخص', 'توصية');
select public.submit_session_report((select id from public.sessions where position = 2), 'absent', 'met', 5::smallint);
select t.ok((select status from public.sessions where position = 1) = 'completed', 'حاضر → completed');
select t.ok((select status from public.sessions where position = 2) = 'missed_student', 'غائب → missed_student');
select t.ok((select participation from public.session_reports r join public.sessions s on s.id = r.session_id where s.position = 2) is null,
  'تقرير الغياب لا يحمل تقييمات');
select t.denied($q$ insert into public.session_reports (session_id, instructor_id, attendance) values ((select id from public.sessions where position = 3), '00000000-0000-0000-0000-0000000b0001', 'absent') $q$,
  'لا كتابة مباشرة في التقارير');

select t.as_user('00000000-0000-0000-0000-0000000e0001');
select t.ok((select count(*) from public.session_reports) = 2, 'ولي الأمر يرى تقارير جلسات طفله');
select t.as_user('00000000-0000-0000-0000-0000000e0002');
select t.ok((select count(*) from public.session_reports) = 0, 'ولي أمر آخر لا يرى التقارير');

select t.as_service();
\echo ✅ اكتملت اختبارات البرامج والتسجيلات والجلسات
