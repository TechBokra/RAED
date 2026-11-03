-- يختبر السجل التلقائي لقرارات الإدارة، وأن الإداري المخوَّل يقدر على اعتماد جلسة وتفعيل خطة.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'boss@example.test', '{}'),
  ('aaaaaaaa-0000-0000-0000-000000000002', 'plain@example.test', '{}');
update public.user_profiles set role = 'super_admin' where id = 'aaaaaaaa-0000-0000-0000-000000000001';

-- ولي أمر عادي لا يعتمد جلسة (RLS: لا يرى ولا يعدّل → 0 صف)
select t.as_user('aaaaaaaa-0000-0000-0000-000000000002');
update public.program_sessions set status = 'approved', approved_at = now() where position = 1;
select t.as_service();
select t.ok((select status from public.program_sessions where position = 1) = 'draft', 'ولي الأمر لا يعتمد جلسة');

-- المدير العام يعتمد جلسة → يُسجَّل
select t.as_user('aaaaaaaa-0000-0000-0000-000000000001');
update public.program_sessions
   set status = 'approved', approved_by = 'aaaaaaaa-0000-0000-0000-000000000001', approved_at = now()
 where position = 1;
select t.as_service();
select t.ok((select status from public.program_sessions where position = 1) = 'approved', 'المدير العام يعتمد جلسة');
select t.ok((select count(*) from public.audit_logs where entity = 'program_sessions'
              and actor_id = 'aaaaaaaa-0000-0000-0000-000000000001'
              and details -> 'changes' -> 'status' ->> 'to' = 'approved') = 1, 'اعتماد الجلسة سُجّل بمن ومن→إلى');

-- تعديل لا يغيّر الأعمدة المراقَبة لا يُسجَّل
select t.as_user('aaaaaaaa-0000-0000-0000-000000000001');
update public.program_sessions set title = title || ' ' where position = 1;
select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity = 'program_sessions') = 1, 'تعديل غير مراقَب لا يُسجَّل');

-- تعديل بلا مستخدم (الخادم المباشر) لا يُسجَّل
update public.program_sessions set status = 'draft', approved_by = null, approved_at = null where position = 1;
select t.ok((select count(*) from public.audit_logs where entity = 'program_sessions') = 1, 'تغيير بلا auth.uid لا يُسجَّل');

-- اعتماد أول 12 جلسة ثم تفعيل خطة 12 (يمرّ) وسعرها يُسجَّل
update public.program_sessions set status = 'approved', approved_by = 'aaaaaaaa-0000-0000-0000-000000000001', approved_at = now() where position <= 12;
select t.as_user('aaaaaaaa-0000-0000-0000-000000000001');
update public.program_plans set is_active = true where sessions_count = 12;
update public.program_plans set price_total = 7000 where sessions_count = 12;
select t.as_service();
select t.ok((select is_active from public.program_plans where sessions_count = 12), 'خطة 12 تُفعَّل بعد اعتماد 12 جلسة');
select t.ok((select count(*) from public.audit_logs where entity = 'program_plans') = 2, 'التفعيل والسعر سُجّلا');

-- خطة 36 لا تُفعَّل بـ12 جلسة فقط معتمدة
do $$
begin
  begin
    perform t.as_user('aaaaaaaa-0000-0000-0000-000000000001');
    update public.program_plans set is_active = true where sessions_count = 36;
    raise exception 'FAIL: فُعِّلت خطة 36 بمنهج ناقص';
  exception when check_violation then
    perform t.as_service();
    raise notice 'ok - خطة 36 لا تُفعَّل بمنهج ناقص';
  end;
end $$;

-- التشغيل المباشر للدالة ممنوع
select t.as_user('aaaaaaaa-0000-0000-0000-000000000001');
do $$
begin
  begin
    perform public.audit_column_changes();
    raise exception 'FAIL: استُدعيت دالة المُشغِّل مباشرة';
  exception when insufficient_privilege then
    raise notice 'ok - دالة المُشغِّل غير قابلة للاستدعاء المباشر';
  end;
end $$;
select t.as_service();
\echo ✅ اكتملت اختبارات سجل التدقيق
