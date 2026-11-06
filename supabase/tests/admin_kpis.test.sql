-- اختبارات: admin_kpis (الصلاحية، الأرقام، عدم تسريب بيانات شخصية).
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000a0005', 'adm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0006', 'sup0@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-0000000b0b01', 'تقارير', array['canViewReports']),
  ('00000000-0000-0000-0000-0000000b0b02', 'بلا تقارير', array['canManageEnrollments']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-0000000b0b01'
  where id = '00000000-0000-0000-0000-0000000a0005';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-0000000b0b02'
  where id = '00000000-0000-0000-0000-0000000a0006';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years 3 months')::date);
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status)
values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000a0001',
        '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012', 'active');

-- صلاحية التقارير
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.ok((public.admin_kpis() -> 'people' ->> 'guardians')::int = 2, 'يعدّ أولياء الأمور (الإداريان بدورين آخرين لا يُعدّان)');
select t.ok((public.admin_kpis() -> 'funnel' ->> 'paid')::int = 1, 'القمع: ولي أمر واحد دفع');
select t.ok((public.admin_kpis() -> 'money' ->> 'confirmed_total')::numeric = 1000, 'الإيراد المؤكد = ثمن الخطة');
select t.ok((public.admin_kpis() -> 'engagement' ->> 'active_children')::int = 1, 'طفل فعّال واحد');
select t.ok((public.admin_kpis())::text !~ 'example\.test|ولي أمر|طفل ١', 'لا بيانات شخصية في الناتج');

-- بلا الصلاحية أو زائر: مرفوض
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.denied($$select public.admin_kpis()$$, 'إداري بلا canViewReports مرفوض');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.admin_kpis()$$, 'ولي الأمر مرفوض');
select t.as_anon();
select t.denied($$select public.admin_kpis()$$, 'الزائر مرفوض');
select t.as_service();
