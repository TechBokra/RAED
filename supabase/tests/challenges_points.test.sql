-- اختبارات: بنك التحديات، الإسناد اليومي، التصحيح من الخادم، النقاط، الشارات.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- ── مستخدمون ────────────────────────────────────────────────
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000f0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000f0003', 'i1@example.test', '{"full_name":"مدرب"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0005', 'sup0@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0006', 'kid@students.test', '{}');

update public.user_profiles set role = 'instructor' where id = '00000000-0000-0000-0000-0000000f0003';
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000f0006';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000f0005';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000f0001', 'طفل ١', (current_date - interval '7 years 3 months')::date, '00000000-0000-0000-0000-0000000f0006'),
  ('00000000-0000-0000-0000-0000000d1002', '00000000-0000-0000-0000-0000000f0002', 'طفل ٢', (current_date - interval '7 years 3 months')::date, null),
  ('00000000-0000-0000-0000-0000000d1003', '00000000-0000-0000-0000-0000000f0001', 'طفل ٣', (current_date - interval '8 years 1 month')::date, null);

insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b1001', '00000000-0000-0000-0000-0000000f0003', 'مدرب', 'active');

-- برنامج + منهج + خطة + تسجيل مفعَّل (بيانات اختبار)
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e1001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000e1001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now()
from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000a1001', '00000000-0000-0000-0000-0000000e1001', 'خطة 12', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id)
  values ('00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000a1001', 'pending_payment', '00000000-0000-0000-0000-0000000b1001');
update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000c1001';
-- الجلسات 1..3 في الماضي؛ الأحدث (3) هي «الجلسة الحالية»
update public.sessions set status = 'completed', scheduled_at = now() - interval '20 days' where position = 1;
update public.sessions set status = 'completed', scheduled_at = now() - interval '13 days' where position = 2;
update public.sessions set status = 'completed', scheduled_at = now() - interval '6 days' where position = 3;

-- ── بنك التحديات (كمدير محتوى) ──────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select t.denied($q$ insert into public.challenge_items (domain, age_band, type, prompt, options)
  values ('psychological', '6-9', 'mcq', 'س', '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]') $q$,
  'إداري بلا canManageContent لا ينشئ تحديات');

select t.as_user('00000000-0000-0000-0000-0000000f0004');

-- A: ترتيب (مرتبط بجلسة 1) | B: اختيار (مرتبط بجلسة 3 = الحالية) | C: صح/خطأ (غير مرتبط)
insert into public.challenge_items (id, domain, age_band, program_session_id, type, prompt, options, created_by) values
  ('00000000-0000-0000-0000-0000000aa001', 'psychological', '6-9',
     (select id from public.program_sessions where position = 1), 'sequence', 'رتّب الخطوات',
     '[{"id":"a","text":"أ"},{"id":"b","text":"ب"},{"id":"c","text":"ج"}]', '00000000-0000-0000-0000-0000000f0004'),
  ('00000000-0000-0000-0000-0000000aa002', 'psychological', '6-9',
     (select id from public.program_sessions where position = 3), 'mcq', 'ما الصحيح؟',
     '[{"id":"a","text":"أ"},{"id":"b","text":"ب"},{"id":"c","text":"ج"}]', '00000000-0000-0000-0000-0000000f0004'),
  ('00000000-0000-0000-0000-0000000aa003', 'psychological', '6-9', null, 'true_false', 'صح أم خطأ؟',
     '[{"id":"true","text":"صح"},{"id":"false","text":"خطأ"}]', '00000000-0000-0000-0000-0000000f0004');

select t.denied($q$ update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id = '00000000-0000-0000-0000-0000000aa002' $q$, 'لا نشر بلا مفتاح إجابة');

insert into public.challenge_answer_keys (item_id, correct, explanation) values
  ('00000000-0000-0000-0000-0000000aa002', '{"choice":"z"}', 'شرح');
select t.denied($q$ update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id = '00000000-0000-0000-0000-0000000aa002' $q$, 'لا نشر والإجابة الصحيحة ليست ضمن الخيارات');
update public.challenge_answer_keys set correct = '{"choice":"b"}' where item_id = '00000000-0000-0000-0000-0000000aa002';

insert into public.challenge_answer_keys (item_id, correct, explanation) values
  ('00000000-0000-0000-0000-0000000aa001', '{"order":["b","a","c"]}', 'الترتيب الصحيح'),
  ('00000000-0000-0000-0000-0000000aa003', '{"choice":"true"}', 'صح');

-- ترتيب ناقص في مفتاح الإجابة يمنع نشر تحدي الترتيب
update public.challenge_answer_keys set correct = '{"order":["a","b"]}' where item_id = '00000000-0000-0000-0000-0000000aa001';
select t.denied($q$ update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id = '00000000-0000-0000-0000-0000000aa001' $q$, 'لا نشر تحدي ترتيب بترتيب لا يضم كل الخيارات');
update public.challenge_answer_keys set correct = '{"order":["b","a","c"]}' where item_id = '00000000-0000-0000-0000-0000000aa001';

-- تحدٍّ بخيار واحد لا يُنشر
insert into public.challenge_items (id, domain, age_band, type, prompt, options)
  values ('00000000-0000-0000-0000-0000000aa009', 'psychological', '6-9', 'mcq', 'خيار واحد', '[{"id":"a","text":"أ"}]');
insert into public.challenge_answer_keys (item_id, correct) values ('00000000-0000-0000-0000-0000000aa009', '{"choice":"a"}');
select t.denied($q$ update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id = '00000000-0000-0000-0000-0000000aa009' $q$, 'لا نشر تحدٍّ بخيار واحد');

-- نشر الثلاثة الصالحة
update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id in ('00000000-0000-0000-0000-0000000aa001', '00000000-0000-0000-0000-0000000aa002', '00000000-0000-0000-0000-0000000aa003');
select t.ok((select count(*) from public.challenge_items where status = 'published') = 3, 'نُشرت الثلاثة الصالحة');

-- ── الأطفال لا يرون المفاتيح ولا غير المُسنَد ────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select count(*) from public.challenge_answer_keys) = 0, 'الطفل لا يرى مفاتيح الإجابة');
select t.ok((select count(*) from public.challenge_items) = 0, 'الطفل لا يرى تحديات لم تُسنَد إليه');
select t.ok((select count(*) from public.points_rules) = 0, 'الطفل لا يقرأ قواعد النقاط');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.ok((select count(*) from public.challenge_answer_keys) = 0, 'ولي الأمر لا يرى مفاتيح الإجابة');

-- ── الإسناد اليومي (خادم) ────────────────────────────────────
select t.as_service();
insert into public.badges (code, name, rule) values
  ('dom1', 'شارة المجال', '{"type":"domain_challenges","domain":"psychological","count":1}'),
  ('done2', 'شارة الإتمام', '{"type":"challenges_completed","count":2}'),
  ('streak2', 'شارة السلسلة', '{"type":"correct_streak","count":2}');

select t.ok(public.assign_daily_challenges(public.cairo_today()) = 1, 'يُسنَد تحدٍّ لكل تسجيل نشط');
select t.ok((select item_id from public.challenge_assignments where assigned_for = public.cairo_today()) = '00000000-0000-0000-0000-0000000aa002',
  'يُفضَّل التحدي المرتبط بجلسة المنهج الحالية');
select t.ok(public.assign_daily_challenges(public.cairo_today()) = 0, 'الإسناد آمن للتكرار (تحدٍّ واحد لكل طفل في اليوم)');

-- ── الرؤية ───────────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select count(*) from public.challenge_assignments) = 1, 'الطفل يرى تحديه');
select t.ok((select count(*) from public.challenge_items) = 1, 'الطفل يرى نص تحديه فقط');
select t.ok((select count(*) from public.challenge_answer_keys) = 0, 'ولا يرى مفتاح إجابته');
select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.ok((select count(*) from public.challenge_assignments) = 0, 'ولي أمر آخر لا يرى التحدي');
select t.as_user('00000000-0000-0000-0000-0000000f0003');
select t.ok((select count(*) from public.challenge_assignments) = 1, 'مدرب الطفل يرى الإسناد');

-- ── لا كتابة مباشرة ─────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0006');
update public.challenge_assignments set status = 'answered', is_correct = true, points_awarded = 999;
select t.ok((select status from public.challenge_assignments) = 'pending', 'الطفل لا يعدّل الإسناد مباشرة');
select t.denied($q$ insert into public.points_ledger (child_id, points, source_type, source_id) values ('00000000-0000-0000-0000-0000000d1001', 500, 'manual', 'x') $q$,
  'الطفل لا يضيف نقاطًا مباشرة');
select t.denied($q$ select public.grant_points('00000000-0000-0000-0000-0000000d1001', 'daily_challenge', 'manual', 'x') $q$,
  'دالة منح النقاط الداخلية غير متاحة للعميل');
select t.denied($q$ select public.assign_daily_challenges() $q$, 'دالة الإسناد الداخلية غير متاحة للعميل');

-- ── الإجابة ──────────────────────────────────────────────────
select t.denied($q$ select public.submit_challenge_answer((select id from public.challenge_assignments), '{"choice":"zzz"}'::jsonb) $q$,
  'اختيار ليس ضمن الخيارات مرفوض');

select t.as_service();
select id as assignment_today from public.challenge_assignments where assigned_for = public.cairo_today() \gset

select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.denied(format($q$ select public.submit_challenge_answer(%L::uuid, '{"choice":"b"}'::jsonb) $q$, :'assignment_today'),
  'ولي أمر آخر لا يجيب عن طفل غيره');

select t.as_user('00000000-0000-0000-0000-0000000f0006');
create temp table t_res as select public.submit_challenge_answer(:'assignment_today'::uuid, '{"choice":"b"}'::jsonb, 4200) as r;
grant select on t_res to public;
select t.ok((select (r ->> 'is_correct')::boolean from t_res), 'التصحيح من الخادم: إجابة صحيحة');
select t.ok((select (r ->> 'points_awarded')::int from t_res) = 10, 'النقاط من points_rules (10)');
select t.ok((select r -> 'correct' ->> 'choice' from t_res) = 'b', 'الإجابة الصحيحة تُكشف بعد الإجابة فقط');
select t.ok((select (r ->> 'total_points')::int from t_res) = 10, 'الرصيد 10');
select t.denied(format($q$ select public.submit_challenge_answer(%L::uuid, '{"choice":"a"}'::jsonb) $q$, :'assignment_today'),
  'لا إجابة ثانية عن نفس التحدي');
select t.ok(public.child_points('00000000-0000-0000-0000-0000000d1001') = 10, 'الطفل يرى رصيده');
select t.ok((select count(*) from public.child_badges) = 1, 'نال شارة المجال بعد أول تحدٍّ');

-- ── يوم ثانٍ (أمس): يجيب ولي الأمر (طفل صغير على جهاز أهله) بإجابة خاطئة ──
select t.as_service();
select t.ok(public.assign_daily_challenges(public.cairo_today() - 1) = 1, 'إسناد تحدٍّ ليوم أمس');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
create temp table t_res2 as
  select public.submit_challenge_answer(
    a.id,
    case when a.item_id = '00000000-0000-0000-0000-0000000aa001'
         then '{"order":["a","b","c"]}'::jsonb else '{"choice":"false"}'::jsonb end) as r
  from public.challenge_assignments a where a.assigned_for = public.cairo_today() - 1;
grant select on t_res2 to public;
select t.ok(not (select (r ->> 'is_correct')::boolean from t_res2), 'إجابة خاطئة تُصحَّح خاطئة');
select t.ok((select (r ->> 'points_awarded')::int from t_res2) = 10, 'النقاط على الإتمام لا على الصواب');
select t.ok((select (r ->> 'total_points')::int from t_res2) = 20, 'الرصيد 20');
select t.ok((select count(*) from public.child_badges) = 2, 'شارة الإتمام (تحديان) منحت، وشارة السلسلة لا (إجابة واحدة صحيحة فقط)');
select t.ok((select count(*) from public.points_ledger) = 2, 'ولي الأمر يرى سجل نقاط طفله');

-- ── انتهاء الوقت ────────────────────────────────────────────
select t.as_service();
select t.ok(public.assign_daily_challenges(public.cairo_today() - 3) = 1, 'إسناد تحدٍّ قديم (قبل 3 أيام)');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($q$ select public.submit_challenge_answer((select id from public.challenge_assignments where assigned_for = public.cairo_today() - 3), '{"choice":"true"}'::jsonb) $q$,
  'تحدٍّ انتهى وقته (أقدم من أمس) مرفوض');

-- ── السجل والرصيد ───────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.ok((select count(*) from public.points_ledger) = 0, 'ولي أمر آخر لا يرى سجل النقاط');
select t.ok(public.child_points('00000000-0000-0000-0000-0000000d1001') = 0, 'ولا رصيدًا');
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok(public.child_points('00000000-0000-0000-0000-0000000d1001') = 20, 'الطفل يرى رصيده 20');
select t.ok((select count(*) from public.child_badges) = 2, 'الطفل يرى شاراته');

select t.as_service();
select t.ok(public.grant_points('00000000-0000-0000-0000-0000000d1003', 'daily_challenge', 'manual', 'dup1') = 10, 'منح نقاط لأول مرة');
select t.ok(public.grant_points('00000000-0000-0000-0000-0000000d1003', 'daily_challenge', 'manual', 'dup1') = 0, 'نفس المصدر لا يُمنح مرتين');
select t.denied($q$ update public.points_ledger set points = 9999 $q$, 'سجل النقاط لا يُعدَّل (حتى من الخادم)');
select t.denied($q$ delete from public.points_ledger $q$, 'سجل النقاط لا يُحذف مباشرة');
delete from public.child_profiles where id = '00000000-0000-0000-0000-0000000d1003';
select t.ok((select count(*) from public.points_ledger where child_id = '00000000-0000-0000-0000-0000000d1003') = 0,
  'حذف الطفل (بطلب ولي الأمر) يحذف نقاطه بالسلسلة');

-- ── تعديل المحتوى وقواعد النقاط ─────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0004');
select t.denied($q$ update public.challenge_items set prompt = 'نص جديد' where id = '00000000-0000-0000-0000-0000000aa002' $q$,
  'لا يُعدَّل نص تحدٍّ سبق إسناده');
update public.points_rules set points = 999 where key = 'daily_challenge';
select t.as_service();
select t.ok((select points from public.points_rules where key = 'daily_challenge') = 10, 'إدارة المحتوى لا تغيّر قواعد النقاط (بلا canManageSettings)');

\echo ✅ اكتملت اختبارات التحديات والنقاط والشارات
