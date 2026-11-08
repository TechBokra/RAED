-- اختبارات: مسار الأسبوع (المرحلة 1) — الإسناد حسب يوم الجلسة، الإتمام والنقاط، الهدف الأسبوعي، الجواز، الإعدادات، والصلاحيات.
-- جلسات المحاكاة متباعدة 10 أيام لتظهر كل أيام المسار (0..9) داخل أسبوع واحد من الجلسة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000f0002', 'g2@example.test', '{"full_name":"ولي أمر آخر"}'),
  ('00000000-0000-0000-0000-0000000f0003', 'i1@example.test', '{"full_name":"مدرب"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0005', 'st@example.test', '{}');
update public.user_profiles set role = 'instructor' where id = '00000000-0000-0000-0000-0000000f0003';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']),
  ('00000000-0000-0000-0000-00000000b0b2', 'إعدادات', array['canManageSettings']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b2'
  where id = '00000000-0000-0000-0000-0000000f0005';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000f0001', 'طفل', (current_date - interval '7 years 3 months')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b1001', '00000000-0000-0000-0000-0000000f0003', 'مدرب', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e1001', 'wp-6-9', 'برنامج المسار', '6-9', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, applied_challenge, status, approved_at)
select '00000000-0000-0000-0000-0000000e1001', n, case when n % 2 = 0 then 'social' else 'psychological' end::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, case when n = 5 then null else 'طبّق ما تعلمته من جلسة ' || n || ' مع أسرتك' end, 'approved', now()
from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000a1001', '00000000-0000-0000-0000-0000000e1001', 'خطة 12', 12, 3, 1000, true);

-- 4 تحديات منشورة لكل جلسة من 1 إلى 4
insert into public.challenge_items (domain, age_band, program_session_id, type, prompt, options, difficulty, created_by)
select ps.domain, '6-9', ps.id, 'mcq', 'سؤال ' || ps.position || '-' || k,
       '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]'::jsonb, 1, '00000000-0000-0000-0000-0000000f0004'
from public.program_sessions ps cross join generate_series(1, 4) k
where ps.program_id = '00000000-0000-0000-0000-0000000e1001' and ps.position <= 4;
insert into public.challenge_answer_keys (item_id, correct, explanation)
select id, '{"choice":"a"}'::jsonb, 'شرح' from public.challenge_items;
update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now();

insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id)
  values ('00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000a1001', 'pending_payment', '00000000-0000-0000-0000-0000000b1001');
update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000c1001';
-- الجلسة k موعدها (اليوم − 50 + 10(k−1)) ظهرًا بتوقيت القاهرة: 1→−50، 2→−40، 3→−30، 4→−20
update public.sessions s
   set status = 'completed',
       scheduled_at = (((public.cairo_today() - 50 + 10 * (s.position - 1)) + time '12:00') at time zone 'Africa/Cairo')
 where s.enrollment_id = '00000000-0000-0000-0000-0000000c1001';

-- ── ١) المفتاح مغلق = السلوك السابق (لا أنشطة يومية) ───────────
do $$
declare
  child constant uuid := '00000000-0000-0000-0000-0000000d1001';
  n int;
begin
  perform t.ok(not public.engagement_open(), 'المفتاح مغلق افتراضيًا');
  n := public.assign_daily_challenges(public.cairo_today() - 45);
  perform t.ok(n = 1, 'المسار المغلق: الإسناد السابق يعمل (تحدٍّ واحد)');
  perform t.ok((select count(*) from public.daily_activities where child_id = child) = 0, 'المسار المغلق: لا صفوف في daily_activities');
  delete from public.challenge_assignments where child_id = child;
end $$;

insert into public.site_settings (key, value, is_public) values ('features.flags', '{"engagement.weekly_path": true}'::jsonb, false)
  on conflict (key) do update set value = excluded.value;

-- ── ٢) أسبوع كامل حول الجلسة 2 (اليوم −40) ──────────────────────
do $$
declare
  enr constant uuid := '00000000-0000-0000-0000-0000000c1001';
  child constant uuid := '00000000-0000-0000-0000-0000000d1001';
  s2 date := public.cairo_today() - 40;
  ps2 uuid := (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e1001' and position = 2);
  act uuid;
  r record;
  got_session int;
begin
  perform t.ok(public.engagement_open(), 'المفتاح مفتوح بعد الضبط');

  -- يوم الجلسة: لا نشاط
  perform t.ok(public.assign_daily_activity(enr, s2) is null, 'يوم الجلسة: لا نشاط');

  -- 1 و2 و4 و7: تحدي من الجلسة الحالية
  foreach got_session in array array[1, 2, 4, 7] loop
    act := public.assign_daily_activity(enr, s2 + got_session);
    perform t.ok(act is not null, format('يوم %s: أُسند نشاط', got_session));
    select da.slot, i.program_session_id as psid into r
      from public.daily_activities da
      join public.challenge_assignments ca on ca.id = da.challenge_assignment_id
      join public.challenge_items i on i.id = ca.item_id
     where da.id = act;
    perform t.ok(r.slot = 'challenge' and r.psid = ps2, format('يوم %s: تحدٍّ من الجلسة الحالية', got_session));
  end loop;

  -- 3: مهمة تطبيق من المنهج
  act := public.assign_daily_activity(enr, s2 + 3);
  select * into r from public.daily_activities where id = act;
  perform t.ok(r.slot = 'mission' and r.body = 'طبّق ما تعلمته من جلسة 2 مع أسرتك' and r.challenge_assignment_id is null,
               'يوم 3: مهمة بنص applied_challenge');

  -- 5: مراجعة من جلسة سابقة لم تُسنَد
  act := public.assign_daily_activity(enr, s2 + 5);
  select da.slot, p.position as pos into r
    from public.daily_activities da
    join public.challenge_assignments ca on ca.id = da.challenge_assignment_id
    join public.challenge_items i on i.id = ca.item_id
    join public.program_sessions p on p.id = i.program_session_id
   where da.id = act;
  perform t.ok(r.slot = 'review' and r.pos = 1, 'يوم 5: مراجعة من الجلسة 1');

  -- 6: تمهيد بعنوان الجلسة القادمة
  act := public.assign_daily_activity(enr, s2 + 6);
  select * into r from public.daily_activities where id = act;
  perform t.ok(r.slot = 'preview' and r.body like '%جلسة 3%', 'يوم 6: تمهيد بعنوان الجلسة 3');

  -- بعد اليوم 7: لا شيء
  perform t.ok(public.assign_daily_activity(enr, s2 + 8) is null, 'يوم 8: لا نشاط');
  perform t.ok(public.assign_daily_activity(enr, s2 + 9) is null, 'يوم 9: لا نشاط');

  -- الإسناد مرتين لنفس اليوم لا يكرر
  perform t.ok(public.assign_daily_activity(enr, s2 + 1) is null, 'لا إسناد ثانٍ لنفس اليوم');
  perform t.ok((select count(*) from public.daily_activities where child_id = child and assigned_for between s2 and s2 + 9) = 7,
               '7 أنشطة في الأسبوع (4 تحديات + مهمة + مراجعة + تمهيد)');
  -- لا تحدٍّ مكرر
  perform t.ok((select count(*) from public.challenge_assignments where child_id = child)
               = (select count(distinct item_id) from public.challenge_assignments where child_id = child), 'لا تحدٍّ مكرر');
end $$;

-- ── ٣) نصوص بديلة: المنشور فقط، والمسودة تُتجاهل ─────────────────
do $$
declare
  enr constant uuid := '00000000-0000-0000-0000-0000000c1001';
  s3 date := public.cairo_today() - 30;
  ps3 uuid := (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e1001' and position = 3);
  ps4 uuid := (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e1001' and position = 4);
  act uuid;
  b text;
begin
  insert into public.engagement_items (kind, program_session_id, body, status) values
    ('mission', ps3, 'نص بديل للمهمة', 'published'),
    ('preview', ps4, 'مسودة لا تظهر', 'draft');
  act := public.assign_daily_activity(enr, s3 + 3);
  select body into b from public.daily_activities where id = act;
  perform t.ok(b = 'نص بديل للمهمة', 'النص البديل المنشور يحل محل نص المنهج');
  act := public.assign_daily_activity(enr, s3 + 6);
  select body into b from public.daily_activities where id = act;
  perform t.ok(b like '%جلسة 4%' and b not like '%مسودة%', 'نص التمهيد المسودة يُتجاهل');
end $$;

-- ── ٤) الإتمام والنقاط والهدف الأسبوعي والشارات ────────────────────
-- الجلسة 4 تُنقل إلى (اليوم − 3): الأيام −2 و−1 تحدٍّ، واليوم مهمة تطبيق (جلسة 4 لها نص).
update public.sessions set scheduled_at = (((public.cairo_today() - 3) + time '12:00') at time zone 'Africa/Cairo')
 where enrollment_id = '00000000-0000-0000-0000-0000000c1001' and position = 4;
update public.sessions set scheduled_at = null, status = 'unscheduled'
 where enrollment_id = '00000000-0000-0000-0000-0000000c1001' and position > 4;

insert into public.badges (code, name, rule) values
  ('t_mission_1', 'اختبار مهمة', '{"type":"missions_done","count":1}'),
  ('t_wk_1', 'اختبار هدف أسبوعي', '{"type":"weekly_goal_streak","count":1}');
select t.denied($q$ insert into public.badges (code, name, rule) values ('t_bogus', 'x', '{"type":"bogus","count":1}') $q$, 'نوع قاعدة شارة غير معروف مرفوض');

-- هدف أسبوعي = 1 ليكون الاختبار مستقلًا عن يوم الأسبوع
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select public.admin_set_engagement_config('{"weeklyGoal":1,"windowDays":3,"levels":[{"name":"مستكشف","minPercent":0},{"name":"منطلق","minPercent":10},{"name":"رائد","minPercent":100}]}'::jsonb);
select t.as_service();

do $$
declare
  enr constant uuid := '00000000-0000-0000-0000-0000000c1001';
  child constant uuid := '00000000-0000-0000-0000-0000000d1001';
  td date := public.cairo_today();
  a1 uuid; a2 uuid; m uuid;
  ca1 uuid;
  res jsonb;
begin
  a1 := public.assign_daily_activity(enr, td - 2);
  a2 := public.assign_daily_activity(enr, td - 1);
  m := public.assign_daily_activity(enr, td);
  perform t.ok(a1 is not null and a2 is not null and m is not null, 'أُسندت ثلاثة أنشطة متتالية');
  perform t.ok((select slot from public.daily_activities where id = m) = 'mission', 'اليوم 3 بعد الجلسة = مهمة');
end $$;

select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.denied(format($q$ select public.complete_daily_activity(%L) $q$, (select id from public.daily_activities where slot = 'mission' and assigned_for = public.cairo_today())), 'ولي أمر آخر لا يتمّ نشاط غيره');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
declare
  td date := public.cairo_today();
  m uuid := (select id from public.daily_activities where slot = 'mission' and assigned_for = td);
  ch uuid := (select id from public.daily_activities where slot = 'challenge' and assigned_for = td - 2);
  ca uuid := (select challenge_assignment_id from public.daily_activities where slot = 'challenge' and assigned_for = td - 2);
  res jsonb;
begin
  begin
    perform public.complete_daily_activity(ch);
    raise exception 'FAIL: إتمام نشاط تحدٍّ بدون إجابة يجب أن يُرفض';
  exception when sqlstate '23514' then null;
  end;

  res := public.complete_daily_activity(m);
  perform t.ok((res ->> 'points_awarded')::int = 15, 'المهمة: 15 نقطة');
  perform t.ok((res ->> 'weekly_goal_met')::boolean, 'الهدف الأسبوعي (1) تحقق بأول نشاط');
  begin
    perform public.complete_daily_activity(m);
    raise exception 'FAIL: إتمام المهمة مرتين يجب أن يُرفض';
  exception when sqlstate '23514' then null;
  end;

  res := public.submit_challenge_answer(ca, '{"choice":"b"}'::jsonb, 1500);
  perform t.ok((res ->> 'points_awarded')::int = 10, 'التحدي: 10 نقاط ولو كانت الإجابة خطأ');
  perform t.ok((select status from public.daily_activities where id = ch) = 'done', 'إجابة التحدي تُتمّ النشاط اليومي');
end $$;

select t.as_service();
do $$
declare
  child constant uuid := '00000000-0000-0000-0000-0000000d1001';
  weeks int;
begin
  select count(distinct public.cairo_week_start(assigned_for)) into weeks from public.daily_activities where child_id = child and status = 'done';
  perform t.ok((select count(*) from public.points_ledger where child_id = child and source_type = 'weekly_goal_met') = weeks,
               'مكافأة الهدف الأسبوعي مرة واحدة لكل أسبوع');
  perform t.ok((select coalesce(sum(points), 0) from public.points_ledger where child_id = child) = 15 + 10 + 20 * weeks,
               'مجموع النقاط = مهمة 15 + تحدٍّ 10 + مكافآت الأسابيع');
  perform t.ok(exists (select 1 from public.child_badges cb join public.badges b on b.id = cb.badge_id where cb.child_id = child and b.code = 't_mission_1'),
               'شارة المهام تُمنح');
  perform t.ok(exists (select 1 from public.child_badges cb join public.badges b on b.id = cb.badge_id where cb.child_id = child and b.code = 't_wk_1'),
               'شارة الهدف الأسبوعي تُمنح');
end $$;

-- نافذة الإجابة: نشاط مضى عليه أكثر من 3 أيام لا يُتمّ
do $$
declare
  old_act uuid := (select id from public.daily_activities where slot = 'mission' and assigned_for = public.cairo_today() - 27);
begin
  perform t.ok(old_act is not null, 'يوجد نشاط قديم للاختبار');
end $$;
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied(format($q$ select public.complete_daily_activity(%L) $q$, (select id from public.daily_activities where slot = 'mission' and assigned_for = public.cairo_today() - 27)), 'خارج نافذة الإجابة (3 أيام) مرفوض');

-- ── ٥) جواز رائد ─────────────────────────────────────────────
select t.as_service();
-- حضور الجلسة 4 (فيها أنشطة مكتملة) والجلسة 3 (بلا أنشطة مكتملة)
insert into public.points_ledger (child_id, points, source_type, source_id, reason)
select '00000000-0000-0000-0000-0000000d1001', 20, 'session_completed', s.id::text, 'حضور'
  from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000c1001' and s.position in (3, 4);

select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
declare
  p jsonb := public.child_passport('00000000-0000-0000-0000-0000000d1001');
begin
  perform t.ok((p ->> 'stamps')::int = 1, 'ختم واحد فقط: الجلسة المحضورة التي فيها نشاط');
  perform t.ok((p ->> 'plan_sessions')::int = 12 and (p ->> 'percent')::int = 8, 'النسبة 8% من 12 جلسة');
  perform t.ok(p -> 'level' ->> 'name' = 'مستكشف' and (p -> 'next_level' ->> 'name') = 'منطلق', 'المستوى مستكشف والتالي منطلق');
end $$;
select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.denied($q$ select public.child_passport('00000000-0000-0000-0000-0000000d1001') $q$, 'ولي أمر آخر لا يقرأ الجواز');
select t.as_anon();
select t.denied($q$ select public.child_passport('00000000-0000-0000-0000-0000000d1001') $q$, 'الزائر لا يقرأ الجواز');

-- ── ٦) الإعدادات وقواعد النقاط ───────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":3,"levels":[{"name":"أ","minPercent":0},{"name":"ب","minPercent":50}]}'::jsonb) $q$, 'ولي الأمر لا يضبط إعدادات المسار');
select t.denied($q$ select public.admin_set_points_rule('mission_done', 20, true) $q$, 'ولي الأمر لا يضبط النقاط');
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":9,"windowDays":3,"levels":[{"name":"أ","minPercent":0},{"name":"ب","minPercent":50}]}'::jsonb) $q$, 'هدف أسبوعي خارج 1–6 مرفوض');
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":3,"levels":[{"name":"أ","minPercent":0},{"name":"ب","minPercent":60},{"name":"ج","minPercent":40}]}'::jsonb) $q$, 'نسب مستويات غير تصاعدية مرفوضة');
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":3,"levels":[{"name":"أ","minPercent":5},{"name":"ب","minPercent":50}]}'::jsonb) $q$, 'المستوى الأول يجب أن يبدأ من 0');
select t.denied($q$ select public.admin_set_points_rule('mission_done', 900, true) $q$, 'نقاط فوق 500 مرفوضة');
select t.denied($q$ select public.admin_set_points_rule('nope', 5, true) $q$, 'قاعدة نقاط مجهولة مرفوضة');
select public.admin_set_points_rule('mission_done', 18, true);
select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":4,"levels":[{"name":"أول","minPercent":0},{"name":"ثانٍ","minPercent":50}]}'::jsonb);
do $$
declare c jsonb := public.engagement_config();
begin
  perform t.ok((c ->> 'weeklyGoal')::int = 3 and (c ->> 'windowDays')::int = 4 and jsonb_array_length(c -> 'levels') = 2, 'الإعداد المحفوظ يُقرأ');
  perform t.ok((select points from public.points_rules where key = 'mission_done') = 18, 'قاعدة النقاط تغيّرت');
end $$;

-- اسم المرشد: افتراضي «بوصلة»، يُحفظ ويُقرأ، ويبقى عند الحفظ بدونه، وحدوده 1–20 حرفًا
do $$
begin
  perform t.ok(public.engagement_config() ->> 'guideName' = 'بوصلة', 'اسم المرشد الافتراضي بوصلة');
end $$;
select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":4,"guideName":"  رفيق  ","levels":[{"name":"أول","minPercent":0},{"name":"ثانٍ","minPercent":50}]}'::jsonb);
do $$
begin
  perform t.ok(public.engagement_config() ->> 'guideName' = 'رفيق', 'اسم المرشد المحفوظ يُقرأ مقصوصًا');
end $$;
select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":4,"levels":[{"name":"أول","minPercent":0},{"name":"ثانٍ","minPercent":50}]}'::jsonb);
do $$
begin
  perform t.ok(public.engagement_config() ->> 'guideName' = 'رفيق', 'الحفظ بدون الاسم يُبقي المحفوظ');
end $$;
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":4,"guideName":"   ","levels":[{"name":"أول","minPercent":0},{"name":"ثانٍ","minPercent":50}]}'::jsonb) $q$, 'اسم مرشد فارغ مرفوض');
select t.denied($q$ select public.admin_set_engagement_config('{"weeklyGoal":3,"windowDays":4,"guideName":"اسم طويل جدا جدا جدا جدا جدا","levels":[{"name":"أول","minPercent":0},{"name":"ثانٍ","minPercent":50}]}'::jsonb) $q$, 'اسم مرشد أطول من 20 مرفوض');

select t.as_service();
do $$
begin
  perform t.ok(exists (select 1 from public.audit_logs where entity = 'site_settings' and entity_id = 'engagement.config')
               and exists (select 1 from public.audit_logs where entity = 'points_rules' and entity_id = 'mission_done'), 'التعديلان في سجل التدقيق');
end $$;

-- ── ٧) الصلاحيات (RLS) ───────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
begin
  perform t.ok((select count(*) from public.daily_activities) > 0, 'ولي الأمر يرى أنشطة طفله');
  perform t.ok((select count(*) from public.engagement_items) = 0, 'ولي الأمر لا يرى جدول النصوص البديلة');
  perform t.ok((select count(*) from public.guide_phrases) > 0, 'عبارات المرشد النشطة مقروءة');
end $$;
select t.denied($q$ insert into public.engagement_items (kind, program_session_id, body, status) values ('mission', (select id from public.program_sessions limit 1), 'محاولة', 'published') $q$, 'ولي الأمر لا يكتب نصًا بديلًا');
do $$
declare n int;
begin
  update public.daily_activities set status = 'done', completed_at = now() where status = 'pending';
  get diagnostics n = row_count;
  perform t.ok(n = 0, 'ولي الأمر لا يعدّل أنشطة اليوم مباشرة (لا صفوف تأثرت)');
end $$;
select t.as_user('00000000-0000-0000-0000-0000000f0002');
do $$
begin
  perform t.ok((select count(*) from public.daily_activities) = 0, 'ولي أمر آخر لا يرى أنشطة غيره');
end $$;
select t.as_user('00000000-0000-0000-0000-0000000f0004');
do $$
begin
  perform t.ok((select count(*) from public.engagement_items) >= 2, 'مدير المحتوى يرى النصوص البديلة');
end $$;

select t.as_service();
\echo ok - weekly_path
