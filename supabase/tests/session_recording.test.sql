-- يختبر تسجيل الجلسات: الإعداد (صلاحية وتحقق)، موافقة ولي الأمر (منح وسحب وحارس التعديل المباشر)، وتدقيق المشاهدة والحذف.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('22222222-2222-2222-2222-000000000001', 'boss@example.test'),
  ('22222222-2222-2222-2222-000000000002', 'g1@example.test'),
  ('22222222-2222-2222-2222-000000000003', 'g2@example.test'),
  ('22222222-2222-2222-2222-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = '22222222-2222-2222-2222-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '22222222-2222-2222-2222-000000000004';

update public.program_sessions set status = 'approved', approved_by = '22222222-2222-2222-2222-000000000001', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-2222-0000-0000-0000000000a1', '22222222-2222-2222-2222-000000000002', 'طفل ١', (current_date - interval '8 years 1 month')::date);

select t.as_user('22222222-2222-2222-2222-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, preferred_slot)
select 'dddddddd-2222-0000-0000-000000000001', '22222222-2222-2222-2222-000000000002',
       'cccccccc-2222-0000-0000-0000000000a1', id, '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();

-- ── الإعداد: الصلاحية والتحقق ─────────────────────────────────
select t.as_user('22222222-2222-2222-2222-000000000002');
select t.denied($$select public.admin_set_policy_setting('sessions.recording', '{"enabled":true,"retentionDays":7}')$$, 'ولي الأمر لا يغيّر الإعداد');
select t.as_service();

select t.as_user('22222222-2222-2222-2222-000000000001');
select t.denied($$select public.admin_set_policy_setting('sessions.recording', '{"enabled":true,"retentionDays":0}')$$, 'مدة صفر مرفوضة');
select t.denied($$select public.admin_set_policy_setting('sessions.recording', '{"enabled":true,"retentionDays":91}')$$, 'مدة فوق 90 مرفوضة');
select t.denied($$select public.admin_set_policy_setting('sessions.recording', '{"enabled":true,"retentionDays":7.5}')$$, 'مدة كسرية مرفوضة');
select t.denied($$select public.admin_set_policy_setting('sessions.recording', '{"enabled":"yes","retentionDays":7}')$$, 'قيمة منطقية مزوّرة مرفوضة');
select t.denied($$select public.admin_set_policy_setting('other.key', '{"enabled":true,"retentionDays":7}')$$, 'مفتاح خارج القائمة مرفوض');
select t.as_service();

-- ── الموافقة: مغلق افتراضيًا فلا يمكن منحها ───────────────────
select t.as_user('22222222-2222-2222-2222-000000000002');
select t.denied($$select public.set_recording_consent('dddddddd-2222-0000-0000-000000000001', true)$$, 'التسجيل مغلق: لا تُمنح موافقة');
select t.as_service();

select t.as_user('22222222-2222-2222-2222-000000000001');
select public.admin_set_policy_setting('sessions.recording', '{"enabled":true,"retentionDays":7}');
select t.as_service();
select t.ok((select value ->> 'retentionDays' from public.site_settings where key = 'sessions.recording') = '7', 'المدة محفوظة');
select t.ok((select is_public from public.site_settings where key = 'sessions.recording'), 'الإعداد عام ليظهر لولي الأمر');
select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'sessions.recording') = 1, 'الزائر يقرأ المدة');
select t.as_service();

-- ── منح الموافقة وسحبها ───────────────────────────────────────
select t.as_user('22222222-2222-2222-2222-000000000003');
select t.denied($$select public.set_recording_consent('dddddddd-2222-0000-0000-000000000001', true)$$, 'ولي أمر آخر لا يمنح موافقة غيره');
select t.as_service();

select t.as_user('22222222-2222-2222-2222-000000000002');
select t.denied($$update public.enrollments set recording_consent_at = now() where id = 'dddddddd-2222-0000-0000-000000000001'$$, 'لا تعديل مباشر لموافقة التسجيل');
select public.set_recording_consent('dddddddd-2222-0000-0000-000000000001', true);
select t.as_service();
select t.ok((select recording_consent_at is not null from public.enrollments where id = 'dddddddd-2222-0000-0000-000000000001'), 'الموافقة مسجّلة');
select t.ok((select count(*) from public.audit_logs where action = 'recording_consent_granted') = 1, 'منح الموافقة في التدقيق');

select t.as_user('22222222-2222-2222-2222-000000000002');
select public.set_recording_consent('dddddddd-2222-0000-0000-000000000001', false);
select t.as_service();
select t.ok((select recording_consent_at is null from public.enrollments where id = 'dddddddd-2222-0000-0000-000000000001'), 'السحب يعمل');
select t.ok((select count(*) from public.audit_logs where action = 'recording_consent_withdrawn') = 1, 'سحب الموافقة في التدقيق');

-- الإدارة لا تزوّر موافقة
select t.as_user('22222222-2222-2222-2222-000000000001');
select t.denied($$update public.enrollments set recording_consent_at = now() where id = 'dddddddd-2222-0000-0000-000000000001'$$, 'الإدارة لا تزوّر موافقة ولي الأمر');
select t.as_service();

-- ── تدقيق المشاهدة والحذف ─────────────────────────────────────
select t.as_user('22222222-2222-2222-2222-000000000002');
select t.denied($$select public.audit_recording_event('recording_opened', gen_random_uuid(), 'rec-1')$$, 'ولي الأمر لا يسجّل مشاهدة');
select t.as_service();

select t.as_user('22222222-2222-2222-2222-000000000004');
select t.denied($$select public.audit_recording_event('recording_opened', gen_random_uuid(), 'rec-1')$$, 'مشرف بلا صلاحية البلاغات لا يشاهد');
select t.as_service();

select t.as_user('22222222-2222-2222-2222-000000000001');
select public.audit_recording_event('recording_opened', 'eeeeeeee-2222-0000-0000-000000000001', 'rec-abc');
select public.audit_recording_event('recording_deleted', 'eeeeeeee-2222-0000-0000-000000000001', 'rec-abc');
select t.denied($$select public.audit_recording_event('whatever', gen_random_uuid(), 'rec-1')$$, 'إجراء مجهول مرفوض');
select t.as_service();
select t.ok((select count(*) from public.audit_logs where action in ('recording_opened', 'recording_deleted') and details ->> 'recording' = 'rec-abc') = 2,
            'المشاهدة والحذف يُسجَّلان برقم التسجيل');

select t.as_user('22222222-2222-2222-2222-000000000004');
select t.denied($$select public.audit_recording_event('recording_deleted', gen_random_uuid(), 'rec-1')$$, 'الحذف لمدير النظام وحده');
select t.as_service();

select '✅ اكتملت اختبارات تسجيل الجلسات' as done;
