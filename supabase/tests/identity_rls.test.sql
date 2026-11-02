-- اختبارات RLS للهوية والأطفال. تفشل (ON_ERROR_STOP) عند أول انتهاك.
-- كل حالة: تعيين المستخدم، تنفيذ، فحص النتيجة.

\set ON_ERROR_STOP on
\set QUIET on

create schema if not exists t;
grant usage on schema t to public;

create or replace function t.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), false);
  execute 'set role authenticated';
end $$;

create or replace function t.as_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  execute 'set role anon';
end $$;

create or replace function t.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', false);
  execute 'reset role';
end $$;

create or replace function t.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- يتوقع أن ينفّذ النص ويُرفض (42501 أو 23514 أو 23505).
create or replace function t.denied(sql text, msg text) returns void language plpgsql as $$
begin
  begin
    execute sql;
  exception when sqlstate '42501' or sqlstate '23514' or sqlstate '23505' then
    raise notice 'ok - % (رُفض كما ينبغي)', msg;
    return;
  end;
  raise exception 'FAIL: % (نُفّذ ولم يُرفض)', msg;
end $$;

-- ── بيانات الاختبار (كخادم) ─────────────────────────────────
select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'g2@example.test', '{"full_name":"ولي أمر ٢","role":"super_admin"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'kid1@students.test', '{}'),
  ('00000000-0000-0000-0000-0000000000c1', 'admin@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000000d1', 'sup@example.test', '{}');

-- حسابات الطالب والإداريين تُرقّى من الخادم.
update public.user_profiles set role = 'student'
  where id = '00000000-0000-0000-0000-0000000000b1';
update public.user_profiles set role = 'super_admin'
  where id = '00000000-0000-0000-0000-0000000000c1';
update public.user_profiles set role = 'general_supervisor'
  where id = '00000000-0000-0000-0000-0000000000d1';

select t.ok(
  (select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a2') = 'guardian',
  'الدور لا يُؤخذ من raw_user_meta_data (محاولة super_admin عند التسجيل تُتجاهل)');

select t.ok(
  (select full_name from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'ولي أمر ١',
  'الاسم يُؤخذ من بيانات التسجيل للعرض فقط');

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-00000000ca01', '00000000-0000-0000-0000-0000000000a1', 'طفل ١', date '2018-05-01', '00000000-0000-0000-0000-0000000000b1');
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-00000000ca02', '00000000-0000-0000-0000-0000000000a2', 'طفل ٢', date '2017-01-01');

insert into public.site_settings (key, value, is_public) values
  ('support.email', '"x@example.test"', true),
  ('payment.wallet', '"000"', false);

insert into public.notifications (recipient_id, title, message) values
  ('00000000-0000-0000-0000-0000000000a1', 'عنوان', 'رسالة'),
  ('00000000-0000-0000-0000-0000000000a2', 'عنوان', 'رسالة');

-- ── ولي الأمر ١ ─────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000000a1');

select t.ok((select count(*) from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a2') = 0,
  'ولي الأمر لا يرى ملف ولي أمر آخر');
select t.ok((select count(*) from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a1') = 1,
  'ولي الأمر يرى ملفه');
select t.ok((select count(*) from public.user_profiles where id = '00000000-0000-0000-0000-0000000000b1') = 1,
  'ولي الأمر يرى ملف حساب طفله');
select t.ok((select count(*) from public.child_profiles) = 1,
  'ولي الأمر يرى طفله فقط');
select t.ok((select count(*) from public.notifications) = 1,
  'ولي الأمر يرى إشعاراته فقط');
select t.ok((select count(*) from public.site_settings) = 1,
  'غير الإداري يرى الإعدادات العامة فقط');

select t.denied($q$ update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000000a1' $q$,
  'ولي الأمر لا يرقّي نفسه');
select t.denied($q$ insert into public.child_profiles (guardian_id, full_name, birth_date) values ('00000000-0000-0000-0000-0000000000a2', 'x', date '2018-01-01') $q$,
  'لا يُنشئ طفلًا باسم ولي أمر آخر');
select t.denied($q$ insert into public.child_profiles (guardian_id, full_name, birth_date) values ('00000000-0000-0000-0000-0000000000a1', 'x', date '2999-01-01') $q$,
  'تاريخ ميلاد مستقبلي مرفوض');
select t.denied($q$ insert into public.child_profiles (guardian_id, full_name, birth_date, account_profile_id) values ('00000000-0000-0000-0000-0000000000a1', 'x', date '2018-01-01', '00000000-0000-0000-0000-0000000000b1') $q$,
  'ربط حساب الطفل لا يتم من المتصفح');
select t.denied($q$ update public.notifications set title = 'مزوَّر' where recipient_id = '00000000-0000-0000-0000-0000000000a1' $q$,
  'لا يعدّل نص الإشعار');
select t.denied($q$ insert into public.notifications (recipient_id, title, message) values ('00000000-0000-0000-0000-0000000000a1', 'a', 'b') $q$,
  'لا ينشئ إشعارات من المتصفح');
select t.denied($q$ insert into public.audit_logs (action, entity) values ('x', 'y') $q$,
  'لا يكتب في سجل التدقيق من المتصفح');

-- مسموح: يضيف طفلًا لنفسه ويعدّل اسمه ويعلّم الإشعار مقروءًا
insert into public.child_profiles (guardian_id, full_name, birth_date)
  values ('00000000-0000-0000-0000-0000000000a1', 'طفل جديد', date '2019-03-03');
select t.ok((select count(*) from public.child_profiles) = 2, 'يضيف طفلًا لنفسه');
update public.user_profiles set full_name = 'اسم جديد' where id = '00000000-0000-0000-0000-0000000000a1';
select t.ok((select full_name from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'اسم جديد', 'يعدّل اسمه');
update public.notifications set read_at = now() where recipient_id = '00000000-0000-0000-0000-0000000000a1';
select t.ok((select read_at from public.notifications limit 1) is not null, 'يعلّم إشعاره مقروءًا');

-- ── الطالب ──────────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000000b1');
select t.ok((select count(*) from public.child_profiles) = 1, 'الطالب يرى سجله فقط');
select t.ok((select count(*) from public.child_profiles where guardian_id <> '00000000-0000-0000-0000-0000000000a1') = 0,
  'الطالب لا يرى أطفال غيره');
select t.denied($q$ update public.user_profiles set role = 'guardian' where id = '00000000-0000-0000-0000-0000000000b1' $q$,
  'الطالب لا يغيّر دوره');
select t.ok((select count(*) from public.site_settings where is_public) = 1, 'الطالب يرى الإعدادات العامة');

-- ── زائر غير مسجل ───────────────────────────────────────────
select t.as_anon();
select t.ok((select count(*) from public.site_settings) = 1, 'الزائر يرى الإعدادات العامة فقط');
select t.ok((select count(*) from public.user_profiles) = 0, 'الزائر لا يرى أي ملف شخصي');
select t.ok((select count(*) from public.child_profiles) = 0, 'الزائر لا يرى أي طفل');

-- ── إداري بلا صلاحية ─────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000000d1');
select t.ok((select count(*) from public.user_profiles) = 5, 'الإداري يرى كل الملفات');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000000a1';
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'guardian',
  'إداري بلا canManageUsers لا يغيّر الأدوار (الدور لم يتغير)');
select t.ok((select count(*) from public.audit_logs) = 0, 'قراءة التدقيق تحتاج canViewReports (لا صفوف)');

-- ── مدير عام ────────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000000c1');
update public.user_profiles set role = 'instructor' where id = '00000000-0000-0000-0000-0000000000a1';
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000000a1') = 'instructor', 'المدير العام يغيّر الأدوار');
select t.ok((select count(*) from public.child_profiles) = 3, 'المدير العام يرى كل الأطفال');
select t.ok((select count(*) from public.site_settings) = 2, 'المدير العام يرى كل الإعدادات');

select t.as_service();
\echo ✅ اكتملت اختبارات الهوية
