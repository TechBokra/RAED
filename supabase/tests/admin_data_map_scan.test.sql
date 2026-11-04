-- يختبر: دالة فحص خريطة البيانات للإدارة فقط، وتعيد قياسًا حقيقيًا بلا بيانات شخصية.
\set ON_ERROR_STOP on
\set QUIET on

insert into auth.users (id, email) values
  ('11111111-dddd-0000-0000-000000000001', 'boss@example.test'),
  ('11111111-dddd-0000-0000-000000000002', 'g@example.test'),
  ('11111111-dddd-0000-0000-000000000003', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-dddd-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '11111111-dddd-0000-0000-000000000003';

-- ١) من لا يملك الصلاحية يُرفض
select t.as_anon();
select t.denied($$select public.admin_data_map_scan()$$, 'الزائر المجهول لا يفحص');
select t.as_user('11111111-dddd-0000-0000-000000000002');
select t.denied($$select public.admin_data_map_scan()$$, 'ولي الأمر لا يفحص');
-- مشرف عام بلا دور إداري لا يملك canManageSettings
select t.as_user('11111111-dddd-0000-0000-000000000003');
select t.denied($$select public.admin_data_map_scan()$$, 'مشرف بلا صلاحية الإعدادات لا يفحص');

-- ٢) المالك يفحص والشكل صحيح
select t.as_user('11111111-dddd-0000-0000-000000000001');
create temp table scan as select public.admin_data_map_scan() as j;
select t.ok((select (j -> 'db' ->> 'size_bytes')::bigint > 0 from scan), 'حجم القاعدة موجب');
select t.ok((select (j -> 'db' ->> 'tables')::int = (j -> 'db' ->> 'rls_tables')::int from scan), 'كل جداول public بحماية RLS');
select t.ok((select jsonb_array_length(j -> 'tables') = (j -> 'db' ->> 'tables')::int from scan), 'أعداد كل الجداول مُدرجة');
select t.ok((select jsonb_array_length(j -> 'items') = 10 from scan), 'عشرة عناصر انتباه');
select t.ok((select bool_and((i ->> 'count')::int >= 0) from scan, jsonb_array_elements(j -> 'items') i), 'الأعداد غير سالبة');

-- ٣) العدّ يعكس الواقع: طلب انضمام جديد يرفع العدّاد
select t.as_service();
select (j -> 'items' -> 2 ->> 'count')::int as before from scan \gset
insert into public.join_requests (full_name, phone, email, city, birth_date, degree, major, university, graduation_year,
  has_experience, domains, preferred_age_bands, signature_name)
values ('أ ب', '201000000000', 'x@example.test', 'مدينة', '1990-01-01', 'bachelor', 'تخصص', 'جامعة', 2012,
  false, array['social']::public.content_domain[], array['6-9']::public.age_band[], 'أ ب');
select t.as_user('11111111-dddd-0000-0000-000000000001');
select t.ok((select (public.admin_data_map_scan() -> 'items' -> 2 ->> 'count')::int = :before + 1), 'طلب انضمام جديد يظهر في العدّاد');
select t.ok((select public.admin_data_map_scan() -> 'items' -> 2 ->> 'key') = 'join_requests_open', 'ترتيب العناصر ثابت');
