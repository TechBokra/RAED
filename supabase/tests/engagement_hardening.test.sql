-- اختبارات: التحصين — search_path والفهارس وتقسيم السياسات بلا تغيير في الصلاحيات.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

do $$
declare
  fn text;
begin
  foreach fn in array array['cairo_week_start(date)', 'acts_as_guardian_role(public.user_role, date)', 'sessions_reset_reminder()'] loop
    perform t.ok(exists (select 1 from pg_proc where oid = fn::regprocedure and proconfig is not null
                         and proconfig::text like '%search_path%'), fn || ' ثبّتت search_path');
  end loop;
  perform t.ok(public.cairo_week_start(date '2026-11-08') = date '2026-11-07', 'سلوك cairo_week_start لم يتغير (الأحد → السبت السابق)');
end $$;

do $$
begin
  perform t.ok((select count(*) from pg_indexes where schemaname = 'public' and indexname in (
    'daily_activities_program_session_idx', 'engagement_items_program_session_idx',
    'engagement_items_created_by_idx', 'seasons_created_by_idx')) = 4, 'الفهارس الأربعة موجودة');
  -- لا سياسة «for all» (cmd = *) على الجداول الثلاثة، وتبقى سياسة SELECT واحدة لكل منها
  perform t.ok(not exists (select 1 from pg_policies where schemaname = 'public'
    and tablename in ('engagement_items', 'guide_phrases', 'seasons') and cmd = 'ALL'), 'لا سياسة for all');
  perform t.ok((select count(*) from pg_policies where schemaname = 'public'
    and tablename in ('engagement_items', 'guide_phrases', 'seasons') and cmd = 'SELECT') = 3, 'سياسة SELECT واحدة لكل جدول');
  perform t.ok((select count(*) from pg_policies where schemaname = 'public'
    and tablename in ('engagement_items', 'guide_phrases', 'seasons') and cmd in ('INSERT', 'UPDATE', 'DELETE')) = 9, 'إدراج/تعديل/حذف لكل جدول');
end $$;

-- الصلاحيات كما كانت: مدير المحتوى يكتب ويعدّل ويحذف، وولي الأمر لا يفعل
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';

select t.as_user('00000000-0000-0000-0000-0000000f0004');
insert into public.seasons (name, starts_on, ends_on) values ('موسم', current_date, current_date + 3);
update public.seasons set message = 'رسالة تجريبية' where name = 'موسم';
insert into public.guide_phrases (context, body) values ('welcome', 'أهلًا بك في رحلتك');
do $$
begin
  perform t.ok((select message from public.seasons where name = 'موسم') = 'رسالة تجريبية', 'مدير المحتوى يعدّل');
  delete from public.seasons where name = 'موسم';
  perform t.ok(not exists (select 1 from public.seasons where name = 'موسم'), 'مدير المحتوى يحذف');
end $$;

select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($q$ insert into public.guide_phrases (context, body) values ('welcome', 'ممنوع') $q$, 'ولي الأمر لا يدرج عبارة');
do $$
declare n integer;
begin
  update public.guide_phrases set body = 'تعديل غير مسموح';
  get diagnostics n = row_count;
  perform t.ok(n = 0, 'ولي الأمر لا يعدّل عبارة');
  delete from public.guide_phrases;
  get diagnostics n = row_count;
  perform t.ok(n = 0, 'ولي الأمر لا يحذف عبارة');
end $$;
