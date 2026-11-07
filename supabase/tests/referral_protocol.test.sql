-- يختبر بروتوكول الإحالة: ضبط المسؤول (صلاحية وتحقق)، إسناد العاجل للمسؤول، التصنيف بثلاث درجات الموثَّق باسم من قرّر،
-- قرار إبلاغ ولي الأمر (افتراضيًا لا)، تراكم الملاحظات، وحراسة الحقول من التعديل المباشر.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email) values
  ('55555555-5555-5555-5555-000000000001', 'boss@example.test'),
  ('55555555-5555-5555-5555-000000000002', 'g1@example.test'),
  ('55555555-5555-5555-5555-000000000003', 'ins@example.test'),
  ('55555555-5555-5555-5555-000000000004', 'officer@example.test'),
  ('55555555-5555-5555-5555-000000000005', 'noperm@example.test'),
  ('55555555-5555-5555-5555-000000000006', 'g2@example.test');
update public.user_profiles set role = 'super_admin' where id = '55555555-5555-5555-5555-000000000001';
update public.user_profiles set role = 'instructor' where id = '55555555-5555-5555-5555-000000000003';
insert into public.admin_roles (id, name, permissions) values
  ('55555555-5555-0000-0000-0000000000b1', 'حماية', array['canManageIncidents']),
  ('55555555-5555-0000-0000-0000000000b2', 'محتوى', array['canManageContent']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '55555555-5555-0000-0000-0000000000b1'
  where id = '55555555-5555-5555-5555-000000000004';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '55555555-5555-0000-0000-0000000000b2'
  where id = '55555555-5555-5555-5555-000000000005';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('55555555-5555-0000-0000-0000000000a1', '55555555-5555-5555-5555-000000000002', 'طفل', (current_date - interval '10 years')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('55555555-5555-0000-0000-0000000000c1', '55555555-5555-5555-5555-000000000003', 'مدرب', 'active');
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('55555555-5555-0000-0000-0000000000d1', 'rp-10-12', 'برنامج', '10-12', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '55555555-5555-0000-0000-0000000000d1', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('55555555-5555-0000-0000-0000000000e1', '55555555-5555-0000-0000-0000000000d1', 'خطة', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id)
  values ('55555555-5555-0000-0000-0000000000f1', '55555555-5555-5555-5555-000000000002', '55555555-5555-0000-0000-0000000000a1', '55555555-5555-0000-0000-0000000000e1', 'pending_payment', '55555555-5555-0000-0000-0000000000c1');
update public.enrollments set status = 'active';
update public.sessions set status = 'scheduled', scheduled_at = now() - interval '2 hours' where position = 1;
select s.id as s1 from public.sessions s where position = 1 \gset

-- ── الافتراضي: بلا مسؤول، ولا إبلاغ تلقائي ───────────────────
select t.ok((select value ->> 'notifyGuardianOnRed' from public.site_settings where key = 'safeguarding') = 'false', 'لا إبلاغ تلقائي لولي الأمر افتراضيًا');
select t.ok(not (select is_public from public.site_settings where key = 'safeguarding'), 'الإعداد غير عام');
select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'safeguarding') = 0, 'الزائر لا يقرأ الإعداد');
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok((select count(*) from public.site_settings where key = 'safeguarding') = 0, 'ولي الأمر لا يقرأ الإعداد');
select t.as_user('55555555-5555-5555-5555-000000000001');
select t.ok((select count(*) from public.site_settings where key = 'safeguarding') = 1, 'الإدارة تقرأ الإعداد');
select t.as_service();

-- ── ضبط المسؤول ───────────────────────────────────────────────
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":null,"notifyGuardianOnRed":false,"escalationHours":4}')$$, 'ولي الأمر لا يضبط البروتوكول');
select t.as_user('55555555-5555-5555-5555-000000000004');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":null,"notifyGuardianOnRed":false,"escalationHours":4}')$$, 'مسؤول بلا صلاحية الإعدادات لا يضبطه');
select t.as_user('55555555-5555-5555-5555-000000000001');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":"55555555-5555-5555-5555-000000000002","notifyGuardianOnRed":false,"escalationHours":4}')$$, 'ولي أمر لا يُعيَّن مسؤولًا');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":"55555555-5555-5555-5555-000000000005","notifyGuardianOnRed":false,"escalationHours":4}')$$, 'إداري بلا صلاحية البلاغات لا يُعيَّن');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":"not-a-uuid","notifyGuardianOnRed":false,"escalationHours":4}')$$, 'معرّف غير صالح');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":null,"notifyGuardianOnRed":false,"escalationHours":0}')$$, 'مهلة صفر مرفوضة');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":null,"notifyGuardianOnRed":false,"escalationHours":73}')$$, 'مهلة فوق 72 مرفوضة');
select t.denied($$select public.admin_set_safeguarding_setting('{"officerId":null,"notifyGuardianOnRed":"no","escalationHours":4}')$$, 'قيمة منطقية مزوّرة مرفوضة');
select t.denied($$select public.admin_set_safeguarding_setting('{"notifyGuardianOnRed":false,"escalationHours":4}')$$, 'غياب مفتاح المسؤول مرفوض');
select public.admin_set_safeguarding_setting('{"officerId":"55555555-5555-5555-5555-000000000004","notifyGuardianOnRed":false,"escalationHours":6}');
select t.as_service();
select t.ok((select value ->> 'officerId' from public.site_settings where key = 'safeguarding') = '55555555-5555-5555-5555-000000000004', 'المسؤول محفوظ');
select t.ok((select count(*) from public.audit_logs where entity = 'site_settings' and entity_id = 'safeguarding') >= 1, 'الضبط مدوَّن في التدقيق');

-- ── إسناد البلاغ العاجل للمسؤول ──────────────────────────────
select t.as_user('55555555-5555-5555-5555-000000000002');
select public.report_incident(:'s1'::uuid, 'child_safety', 'normal', 'لاحظت أمرًا مقلقًا في سلوك') as inc_red \gset
select public.report_incident(:'s1'::uuid, 'wellbeing_concern', 'normal', 'طفلي بدا حزينًا جدًا بعد الجلسة') as inc_yellow \gset
select public.report_incident(:'s1'::uuid, 'technical', 'normal', 'انقطع الصوت أثناء الجلسة') as inc_tech \gset
select t.as_service();
select t.ok((select handler_id from public.session_incidents where id = :'inc_red') = '55555555-5555-5555-5555-000000000004', 'العاجل مُسنَد للمسؤول');
select t.ok((select handler_id from public.session_incidents where id = :'inc_tech') is null, 'غير العاجل بلا مسؤول');

-- ── التصنيف: الصلاحية والتوثيق ───────────────────────────────
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.denied(format($q$ select public.triage_incident(%L::uuid, 'imminent', 'محاولة تصنيف من ولي أمر', false) $q$, :'inc_red'), 'ولي الأمر لا يصنّف');
select t.as_user('55555555-5555-5555-5555-000000000005');
select t.denied(format($q$ select public.triage_incident(%L::uuid, 'imminent', 'تصنيف بلا صلاحية البلاغات', false) $q$, :'inc_red'), 'إداري بلا صلاحية لا يصنّف');
select t.as_user('55555555-5555-5555-5555-000000000004');
select t.denied(format($q$ select public.triage_incident(%L::uuid, 'psychological', 'قصير', false) $q$, :'inc_yellow'), 'النفسية بلا توثيق كافٍ مرفوضة');
select t.denied(format($q$ select public.triage_incident(%L::uuid, 'imminent', '', false) $q$, :'inc_red'), 'الخطر الوشيك بلا توثيق مرفوض');
select t.denied(format($q$ select public.triage_incident(%L::uuid, null, 'ملاحظة طويلة كفاية', false) $q$, :'inc_red'), 'الدرجة مطلوبة');

-- أحمر: الإبلاغ التلقائي موقوف افتراضيًا
select public.triage_incident(:'inc_red'::uuid, 'imminent', 'اتصلت بخط نجدة الطفل وبدأنا الإجراء', false);
select t.as_service();
select t.ok((select referral_level::text from public.session_incidents where id = :'inc_red') = 'imminent', 'الدرجة محفوظة');
select t.ok((select triaged_by from public.session_incidents where id = :'inc_red') = '55555555-5555-5555-5555-000000000004', 'من قرّر موثَّق');
select t.ok((select status::text from public.session_incidents where id = :'inc_red') = 'in_progress', 'الحالة تنتقل لقيد المتابعة');
select t.ok((select guardian_informed_at from public.session_incidents where id = :'inc_red') is null, 'ولي الأمر لم يُبلَّغ تلقائيًا في الأحمر');
select t.ok((select count(*) from public.notifications where recipient_id = '55555555-5555-5555-5555-000000000002' and title like 'رسالة مهمة%') = 0, 'لا إشعار لولي الأمر');
select t.ok((select count(*) from public.audit_logs where entity = 'session_incidents' and entity_id = :'inc_red' and details ->> 'referral_level' = 'imminent') = 1, 'التصنيف مدوَّن في التدقيق');

-- أصفر مع قرار إبلاغ يدوي
select t.as_user('55555555-5555-5555-5555-000000000004');
select public.triage_incident(:'inc_yellow'::uuid, 'psychological', 'أوصينا ولي الأمر بمستشار أسري', true);
select t.as_service();
select t.ok((select guardian_informed_at from public.session_incidents where id = :'inc_yellow') is not null, 'الإبلاغ اليدوي مسجَّل');
select t.ok((select count(*) from public.notifications where recipient_id = '55555555-5555-5555-5555-000000000002' and title like 'رسالة مهمة%') = 1, 'ولي الأمر يصله إشعار عام');
select t.ok((select message from public.notifications where recipient_id = '55555555-5555-5555-5555-000000000002' and title like 'رسالة مهمة%') not like '%مقلق%', 'الإشعار بلا تفاصيل البلاغ');

-- أخضر بلا ملاحظة، وتراكم الملاحظات
select t.as_user('55555555-5555-5555-5555-000000000004');
select public.triage_incident(:'inc_tech'::uuid, 'pedagogical', '', false);
select public.triage_incident(:'inc_red'::uuid, 'imminent', 'تابعنا مع الجهة المختصة اليوم', false);
select t.as_service();
select t.ok((select referral_level::text from public.session_incidents where id = :'inc_tech') = 'pedagogical', 'التربوية بلا ملاحظة مقبولة');
select t.ok((select referral_note from public.session_incidents where id = :'inc_red') like '%اتصلت بخط نجدة الطفل%'
        and (select referral_note from public.session_incidents where id = :'inc_red') like '%تابعنا مع الجهة المختصة%', 'الملاحظات تتراكم ولا تُمحى');

-- ── الإبلاغ التلقائي إذا فعّلته الإدارة ──────────────────────
select t.as_user('55555555-5555-5555-5555-000000000001');
select public.admin_set_safeguarding_setting('{"officerId":"55555555-5555-5555-5555-000000000004","notifyGuardianOnRed":true,"escalationHours":6}');
select t.as_user('55555555-5555-5555-5555-000000000002');
select public.report_incident(:'s1'::uuid, 'child_safety', 'urgent', 'بلاغ ثانٍ عاجل عن سلامة الطفل') as inc_red2 \gset
select t.as_user('55555555-5555-5555-5555-000000000004');
select public.triage_incident(:'inc_red2'::uuid, 'imminent', 'تصرّف فوري وفق البروتوكول', false);
select t.as_service();
select t.ok((select guardian_informed_at from public.session_incidents where id = :'inc_red2') is not null, 'الإعداد مفعّل: الأحمر يُبلِّغ ولي الأمر');

-- ── الحراسة من التعديل المباشر ───────────────────────────────
select t.as_user('55555555-5555-5555-5555-000000000004');
select t.denied(format($q$ update public.session_incidents set referral_level = 'pedagogical' where id = %L $q$, :'inc_red'), 'لا تعديل مباشر للدرجة');
select t.denied(format($q$ update public.session_incidents set triaged_by = null where id = %L $q$, :'inc_red'), 'لا تزوير لمن قرّر');
select t.denied(format($q$ update public.session_incidents set guardian_informed_at = null where id = %L $q$, :'inc_yellow'), 'لا محو لسجل الإبلاغ');
select t.denied(format($q$ update public.session_incidents set referral_note = 'محو' where id = %L $q$, :'inc_red'), 'لا محو للملاحظات');
update public.session_incidents set status = 'resolved', resolution_note = 'أُغلق بعد المتابعة' where id = :'inc_tech'::uuid;
select t.as_service();
select t.ok((select status::text from public.session_incidents where id = :'inc_tech') = 'resolved', 'تغيير الحالة المباشر لا يزال مسموحًا');

-- ── المسؤول الذي سُحبت صلاحيته يُشعَر مباشرة ─────────────────
update public.user_profiles set admin_role_id = '55555555-5555-0000-0000-0000000000b2'
  where id = '55555555-5555-5555-5555-000000000004';
select t.as_user('55555555-5555-5555-5555-000000000002');
select public.report_incident(:'s1'::uuid, 'child_safety', 'urgent', 'بلاغ ثالث بعد سحب صلاحية المسؤول') as inc_red3 \gset
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '55555555-5555-5555-5555-000000000004' and title = 'بلاغ عاجل بانتظارك') = 1, 'المسؤول بلا صلاحية يُشعَر مباشرة');
