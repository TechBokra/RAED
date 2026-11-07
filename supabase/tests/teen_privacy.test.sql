-- يختبر سرية المراهق: ولي الأمر لا يرى إجابات المراهق في المجالات المحجوبة (فوق الحد العمري) ويرى التقدّم والنقاط،
-- والمدرب والإدارة وحساب الطفل نفسه لا يتأثرون، والإعداد يُضبط بدالة محروسة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email) values
  ('44444444-4444-4444-4444-000000000001', 'boss@example.test'),
  ('44444444-4444-4444-4444-000000000002', 'g1@example.test'),
  ('44444444-4444-4444-4444-000000000003', 'ins@example.test'),
  ('44444444-4444-4444-4444-000000000004', 'teen@students.test'),
  ('44444444-4444-4444-4444-000000000005', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = '44444444-4444-4444-4444-000000000001';
update public.user_profiles set role = 'instructor' where id = '44444444-4444-4444-4444-000000000003';
update public.user_profiles set role = 'student' where id = '44444444-4444-4444-4444-000000000004';
update public.user_profiles set role = 'general_supervisor' where id = '44444444-4444-4444-4444-000000000005';

-- مراهق (14) بحساب خاص، وطفل (9) بلا حساب، لنفس ولي الأمر
insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('44444444-4444-0000-0000-0000000000a1', '44444444-4444-4444-4444-000000000002', 'مراهق', (current_date - interval '14 years 2 months')::date, '44444444-4444-4444-4444-000000000004'),
  ('44444444-4444-0000-0000-0000000000a2', '44444444-4444-4444-4444-000000000002', 'طفل', (current_date - interval '9 years 2 months')::date, null);

insert into public.instructors (id, user_id, display_name, status) values
  ('44444444-4444-0000-0000-0000000000b1', '44444444-4444-4444-4444-000000000003', 'مدرب', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('44444444-4444-0000-0000-0000000000c1', 'tp-13-15', 'برنامج 13-15', '13-15', array['psychological', 'health']::public.content_domain[], true),
  ('44444444-4444-0000-0000-0000000000c2', 'tp-6-9', 'برنامج 6-9', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select p, n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now()
  from (values ('44444444-4444-0000-0000-0000000000c1'::uuid), ('44444444-4444-0000-0000-0000000000c2'::uuid)) v(p), generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('44444444-4444-0000-0000-0000000000d1', '44444444-4444-0000-0000-0000000000c1', 'خطة 12', 12, 3, 1000, true),
  ('44444444-4444-0000-0000-0000000000d2', '44444444-4444-0000-0000-0000000000c2', 'خطة 12', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('44444444-4444-0000-0000-0000000000e1', '44444444-4444-4444-4444-000000000002', '44444444-4444-0000-0000-0000000000a1', '44444444-4444-0000-0000-0000000000d1', 'pending_payment', '44444444-4444-0000-0000-0000000000b1'),
  ('44444444-4444-0000-0000-0000000000e2', '44444444-4444-4444-4444-000000000002', '44444444-4444-0000-0000-0000000000a2', '44444444-4444-0000-0000-0000000000d2', 'pending_payment', '44444444-4444-0000-0000-0000000000b1');
update public.enrollments set status = 'active' where id in ('44444444-4444-0000-0000-0000000000e1', '44444444-4444-0000-0000-0000000000e2');

-- تحدّيات: نفسي (محجوب افتراضيًا)، صحي (غير محجوب)، ونفسي لطفل صغير
insert into public.challenge_items (id, domain, age_band, type, prompt, options) values
  ('44444444-4444-0000-0000-0000000000f1', 'psychological', '13-15', 'mcq', 'س نفسي', '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]'),
  ('44444444-4444-0000-0000-0000000000f2', 'health', '13-15', 'mcq', 'س صحي', '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]'),
  ('44444444-4444-0000-0000-0000000000f3', 'psychological', '6-9', 'mcq', 'س نفسي صغير', '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]');
insert into public.challenge_assignments (id, child_id, enrollment_id, item_id, assigned_for, status, answered_at, response, is_correct, time_ms, points_awarded) values
  ('44444444-4444-0000-0000-0000000000a9', '44444444-4444-0000-0000-0000000000a1', '44444444-4444-0000-0000-0000000000e1', '44444444-4444-0000-0000-0000000000f1', public.cairo_today() - 1, 'answered', now(), '{"choice":"a"}', true, 4000, 5),
  ('44444444-4444-0000-0000-0000000000b9', '44444444-4444-0000-0000-0000000000a1', '44444444-4444-0000-0000-0000000000e1', '44444444-4444-0000-0000-0000000000f2', public.cairo_today() - 2, 'answered', now(), '{"choice":"a"}', true, 6000, 5),
  ('44444444-4444-0000-0000-0000000000c9', '44444444-4444-0000-0000-0000000000a2', '44444444-4444-0000-0000-0000000000e2', '44444444-4444-0000-0000-0000000000f3', public.cairo_today() - 1, 'answered', now(), '{"choice":"a"}', true, 3000, 5);

-- ── الافتراضي: مفعّل من 13 ────────────────────────────────────
select t.ok((select value ->> 'fromAge' from public.site_settings where key = 'privacy.teen') = '13', 'الحد الافتراضي 13');
select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'privacy.teen') = 1, 'الإعداد عام ليُعرض بالنص نفسه');
select t.as_service();

-- ── ولي الأمر ─────────────────────────────────────────────────
select t.as_user('44444444-4444-4444-4444-000000000002');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 0, 'ولي الأمر لا يرى تحدي المراهق النفسي');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000b9') = 1, 'ولي الأمر يرى تحدي المراهق الصحي');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000c9') = 1, 'ولي الأمر يرى تحدي الطفل الصغير');
select t.ok((public.child_progress('44444444-4444-0000-0000-0000000000a1') -> 'challenges' ->> 'answered')::int = 2, 'التقدّم يعدّ «أُنجز» كاملًا');
select t.ok((public.child_progress('44444444-4444-0000-0000-0000000000a1') -> 'challenges' ->> 'correct')::int = 1, 'الصواب لا يشمل المجال المحجوب');
select t.ok((public.child_progress('44444444-4444-0000-0000-0000000000a2') -> 'challenges' ->> 'correct')::int = 1, 'الطفل الصغير: الصواب كامل');
select t.as_service();

-- ── المراهق نفسه والمدرب والإدارة ─────────────────────────────
select t.as_user('44444444-4444-4444-4444-000000000004');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 1, 'المراهق يرى إجابته');
select t.ok((public.child_progress('44444444-4444-0000-0000-0000000000a1') -> 'challenges' ->> 'correct')::int = 2, 'المراهق يرى صوابه كاملًا');
select t.as_user('44444444-4444-4444-4444-000000000003');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 1, 'المدرب يرى الإجابة');
select t.as_user('44444444-4444-4444-4444-000000000001');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 1, 'الإدارة ترى الإجابة');
select t.as_service();

-- ── ضبط الإعداد ───────────────────────────────────────────────
select t.as_user('44444444-4444-4444-4444-000000000002');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":false,"fromAge":13,"domains":[]}')$$, 'ولي الأمر لا يغيّر الإعداد');
select t.as_user('44444444-4444-4444-4444-000000000005');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":false,"fromAge":13,"domains":[]}')$$, 'مشرف بلا صلاحية الإعدادات لا يغيّره');
select t.as_user('44444444-4444-4444-4444-000000000001');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":9,"domains":["social"]}')$$, 'عمر تحت 10 مرفوض');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":19,"domains":["social"]}')$$, 'عمر فوق 18 مرفوض');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":13.5,"domains":["social"]}')$$, 'عمر كسري مرفوض');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":13,"domains":["secret"]}')$$, 'مجال غير معروف مرفوض');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":13,"domains":"social"}')$$, 'المجالات يجب أن تكون قائمة');
select t.denied($$select public.admin_set_policy_setting('privacy.teen', '{"enabled":"yes","fromAge":13,"domains":[]}')$$, 'قيمة منطقية مزوّرة مرفوضة');

-- رفع الحد إلى 15: المراهق (14) يصير مرئيًا لولي الأمر
select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":15,"domains":["social","psychological","psychological"]}');
select t.as_service();
select t.ok((select value -> 'domains' from public.site_settings where key = 'privacy.teen') = '["psychological", "social"]'::jsonb, 'المجالات بلا تكرار وبترتيب ثابت');
select t.ok((select count(*) from public.audit_logs where entity = 'site_settings' and entity_id = 'privacy.teen') >= 1, 'التغيير مُدوَّن في التدقيق');
select t.as_user('44444444-4444-4444-4444-000000000002');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 1, 'تحت الحد العمري الجديد: يراه ولي الأمر');
select t.ok((public.child_progress('44444444-4444-0000-0000-0000000000a1') -> 'challenges' ->> 'correct')::int = 2, 'الصواب كامل تحت الحد');

-- إيقاف الميزة كليًا
select t.as_user('44444444-4444-4444-4444-000000000001');
select public.admin_set_policy_setting('privacy.teen', '{"enabled":false,"fromAge":10,"domains":["psychological"]}');
select t.as_user('44444444-4444-4444-4444-000000000002');
select t.ok((select count(*) from public.challenge_assignments where id = '44444444-4444-0000-0000-0000000000a9') = 1, 'الميزة موقوفة: يرى ولي الأمر');
select t.as_service();

-- ── الدوال المساعدة غير قابلة للاستدعاء من العميل ─────────────
select t.as_user('44444444-4444-4444-4444-000000000002');
select t.denied($$select public.teen_answer_private('44444444-4444-0000-0000-0000000000a1', '44444444-4444-0000-0000-0000000000f1')$$, 'دالة الخصوصية الداخلية مغلقة على العميل');
select t.as_service();

-- ── التقرير الأسبوعي: الصواب وزمن الإجابة بلا المجال المحجوب ───
-- ── التقرير الأسبوعي: الصواب بلا المجال المحجوب ───────────────
select t.as_user('44444444-4444-4444-4444-000000000001');
select public.admin_set_policy_setting('privacy.teen', '{"enabled":true,"fromAge":13,"domains":["psychological"]}');
select t.as_service();
select t.ok(
  (public.weekly_report_metrics('44444444-4444-0000-0000-0000000000a1', '44444444-4444-0000-0000-0000000000e1',
                                public.cairo_week_start(public.cairo_today() - 1)) ->> 'challenges_correct')::int
  = (select count(*) from public.challenge_assignments a
      where a.child_id = '44444444-4444-0000-0000-0000000000a1' and a.is_correct
        and a.id <> '44444444-4444-0000-0000-0000000000a9'
        and a.assigned_for between public.cairo_week_start(public.cairo_today() - 1)
                               and public.cairo_week_start(public.cairo_today() - 1) + 6),
  'التقرير الأسبوعي لا يعدّ صواب المجال المحجوب');
