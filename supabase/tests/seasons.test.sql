-- اختبارات: المواسم — الجدول والصلاحيات وقاعدة الشارة الموسمية season_activities.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000f0001', 'طفل', (current_date - interval '7 years 3 months')::date);
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e1001', 'ss-6-9', 'برنامج', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, applied_challenge, status, approved_at)
select '00000000-0000-0000-0000-0000000e1001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'مهمة ' || n, 'approved', now()
from generate_series(1, 4) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000a1001', '00000000-0000-0000-0000-0000000e1001', 'خطة', 4, 1, 100, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status)
  values ('00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000a1001', 'pending_payment');

-- موسم رمضان افتراضي: من اليوم −10 إلى اليوم +10 (ومعه موسم مقبل لا يدخل في العدّ)
insert into public.seasons (id, name, starts_on, ends_on, message) values
  ('00000000-0000-0000-0000-0000005e0001', 'موسم التجربة', public.cairo_today() - 10, public.cairo_today() + 10, 'موسم خير وتجربة جديدة'),
  ('00000000-0000-0000-0000-0000005e0002', 'موسم قادم', public.cairo_today() + 30, public.cairo_today() + 40, null);

-- قيود الجدول
select t.denied($q$ insert into public.seasons (name, starts_on, ends_on) values ('عكسي', current_date + 5, current_date) $q$, 'نهاية قبل البداية مرفوضة');
select t.denied($q$ insert into public.seasons (name, starts_on, ends_on) values ('طويل جدا', current_date, current_date + 200) $q$, 'موسم أطول من 120 يومًا مرفوض');
select t.denied($q$ insert into public.seasons (name, starts_on, ends_on) values ('أ', current_date, current_date + 5) $q$, 'اسم أقصر من حرفين مرفوض');
select t.denied($q$ insert into public.seasons (name, starts_on, ends_on, message) values ('اسم صحيح', current_date, current_date + 5, 'ab') $q$, 'رسالة أقصر من 3 أحرف مرفوضة');

-- شارة موسمية: 3 أنشطة داخل «موسم التجربة»
insert into public.badges (code, name, rule) values
  ('t_season_3', 'بطل الموسم', '{"type":"season_activities","season":"00000000-0000-0000-0000-0000005e0001","count":3}'),
  ('t_season_ghost', 'موسم مجهول', '{"type":"season_activities","season":"00000000-0000-0000-0000-0000005e0999","count":1}');

-- نشاطان داخل الموسم + نشاط قبله + نشاط معلّق: لا تكفي
insert into public.daily_activities (child_id, enrollment_id, assigned_for, slot, title, status, completed_at) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', public.cairo_today() - 2, 'mission', 'م1', 'done', now()),
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', public.cairo_today() - 1, 'preview', 'م2', 'done', now()),
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', public.cairo_today() - 30, 'mission', 'قبل الموسم', 'done', now()),
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', public.cairo_today(), 'mission', 'معلّق', 'pending', null);
do $$
begin
  perform public.evaluate_badges('00000000-0000-0000-0000-0000000d1001');
  perform t.ok(not exists (select 1 from public.child_badges cb join public.badges b on b.id = cb.badge_id where b.code = 't_season_3'),
               'نشاطان داخل الموسم لا يكفيان (والنشاط قبله والمعلّق لا يُحتسبان)');
end $$;

-- الثالث داخل الموسم: تُمنح الشارة. الشارة المرتبطة بموسم غير موجود لا تُمنح ولا تُسقط التقييم
insert into public.daily_activities (child_id, enrollment_id, assigned_for, slot, title, status, completed_at)
  values ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', public.cairo_today() + 1, 'preview', 'م3', 'done', now());
do $$
begin
  perform public.evaluate_badges('00000000-0000-0000-0000-0000000d1001');
  perform t.ok(exists (select 1 from public.child_badges cb join public.badges b on b.id = cb.badge_id where b.code = 't_season_3'),
               'الشارة الموسمية تُمنح عند إتمام العدد داخل الموسم');
  perform t.ok(not exists (select 1 from public.child_badges cb join public.badges b on b.id = cb.badge_id where b.code = 't_season_ghost'),
               'شارة بموسم غير موجود لا تُمنح');
end $$;

-- ── الصلاحيات ────────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
begin
  perform t.ok((select count(*) from public.seasons) = 2, 'ولي الأمر/الطفل يقرأ المواسم المفعّلة');
end $$;
select t.denied($q$ insert into public.seasons (name, starts_on, ends_on) values ('ممنوع', current_date, current_date + 3) $q$, 'ولي الأمر لا يكتب موسمًا');

select t.as_user('00000000-0000-0000-0000-0000000f0004');
insert into public.seasons (name, starts_on, ends_on, message, is_active)
  values ('موسم موقوف', current_date, current_date + 3, 'رسالة', false);
do $$
begin
  perform t.ok((select count(*) from public.seasons) = 3, 'مدير المحتوى يكتب ويرى الموقوف أيضًا');
end $$;

select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
begin
  perform t.ok((select count(*) from public.seasons where not is_active) = 0, 'الموسم الموقوف لا يراه غير الإدارة');
end $$;

select t.as_anon();
do $$
begin
  perform t.ok((select count(*) from public.seasons) = 0, 'الزائر لا يقرأ المواسم');
end $$;
