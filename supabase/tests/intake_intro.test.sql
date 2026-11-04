-- يختبر استبيان ولي الأمر والجلسة التعريفية المجانية وملاحظات المدرب: الصلاحيات، الإسناد، الخصوصية، الحالات.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000a0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000a0005', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0006', 'sup0@example.test', '{}');
update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000a0003', '00000000-0000-0000-0000-0000000a0004');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000a0005';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a0006';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years')::date),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000a0002', 'طفل ٢', (current_date - interval '8 years')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000a0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000a0004', 'مدرب ٢', 'active');

-- ١) استبيان ولي الأمر
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0001', 'v1', '{"psy1":3,"psy2":2}'::jsonb, 'هدف', 'قلق', 'قوة');
select t.ok((select count(*) from public.intake_assessments) = 1, 'ولي الأمر يرسل استبيان ابنه');
select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0001', 'v1', '{"psy1":4}'::jsonb, null, null, null);
select t.ok((select count(*) from public.intake_assessments) = 1, 'إعادة الإرسال بنفس النسخة تحدّث ولا تكرّر');
select t.ok((select ratings ->> 'psy1' from public.intake_assessments) = '4' and (select goals from public.intake_assessments) is null, 'التحديث يستبدل الإجابات');
select t.denied($$select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0002', 'v1', '{"a":1}'::jsonb)$$, 'لا استبيان لابن غيره');
select t.denied($$select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0001', 'v1', '[1]'::jsonb)$$, 'الإجابات يجب أن تكون كائنًا');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.ok((select count(*) from public.intake_assessments) = 0, 'ولي أمر آخر لا يرى الاستبيان');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied($$select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0001', 'v1', '{"a":1}'::jsonb)$$, 'المدرب لا يكتب استبيان ولي الأمر');
select t.as_anon();
select t.denied($$select public.submit_intake_assessment('00000000-0000-0000-0000-0000000c0001', 'v1', '{"a":1}'::jsonb)$$, 'الزائر لا يستدعي الدالة');

-- ٢) طلب الجلسة التعريفية
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.request_intro_session('00000000-0000-0000-0000-0000000c0001', 'مساءً من فضلكم');
select t.ok((select count(*) from public.intro_sessions where status = 'new') = 1, 'ولي الأمر يطلب جلسة تعريفية');
select t.denied($$select public.request_intro_session('00000000-0000-0000-0000-0000000c0001')$$, 'طلب مفتوح واحد لكل ابن');
select t.denied($$select public.request_intro_session('00000000-0000-0000-0000-0000000c0002')$$, 'لا طلب لابن غيره');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0005' and link = '/admin/intake') = 1, 'الإدارة تُبلَّغ بالطلب');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.intro_sessions) = 0, 'المدرب لا يرى طلبًا غير مسند إليه');
select t.ok((select count(*) from public.intake_assessments) = 0, 'المدرب لا يرى استبيانًا قبل الإسناد');

-- ٣) الجدولة
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'scheduled', '00000000-0000-0000-0000-0000000b0001', now() + interval '2 days', null)$$, 'مشرف بلا صلاحية لا يجدول');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'scheduled', null, now() + interval '2 days', null)$$, 'الجدولة تحتاج مدربًا');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'scheduled', '00000000-0000-0000-0000-0000000b0001', now() - interval '1 day', null)$$, 'الموعد في الماضي مرفوض');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'scheduled', '00000000-0000-0000-0000-0000000b0001', now() + interval '2 days', 'http://x.test')$$, 'الرابط https فقط');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'completed', null, null, null)$$, 'الإدارة لا تضع «مكتمل» مباشرة');
select public.admin_update_intro_session((select id from public.intro_sessions), 'scheduled', '00000000-0000-0000-0000-0000000b0001', now() + interval '2 days', 'https://meet.example.test/x');
select t.ok((select status = 'scheduled' and instructor_id is not null and meeting_url is not null from public.intro_sessions), 'جُدولت الجلسة');
select t.ok((select count(*) from public.audit_logs where entity = 'intro_sessions' and action = 'intro_session_scheduled') = 1, 'الجدولة تُسجَّل في التدقيق');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0001' and title like 'حُدّد موعد%') = 1, 'ولي الأمر يُبلَّغ بالموعد');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0003' and link = '/instructor/intro') = 1, 'المدرب يُبلَّغ بالإسناد');

-- ٤) المدرب المسند
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.intro_sessions) = 1, 'المدرب المسند يرى الجلسة');
select t.ok((select count(*) from public.intake_assessments) = 1, 'المدرب المسند يرى استبيان الطفل');
select t.denied($$select public.submit_coach_observation((select id from public.intro_sessions), '{"a":3}'::jsonb, 'ملاحظات')$$, 'لا ملاحظات قبل موعد الجلسة');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.intro_sessions) = 0 and (select count(*) from public.intake_assessments) = 0, 'مدرب آخر لا يرى شيئًا');
select t.denied($$select public.submit_coach_observation((select id from public.intro_sessions), '{"a":3}'::jsonb, 'x')$$, 'مدرب آخر لا يسجل ملاحظات (لا يرى الجلسة)');

-- نقدّم الموعد ليصبح ماضيًا (خدمة).
select t.as_service();
update public.intro_sessions set scheduled_at = now() - interval '1 hour';

select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.denied($$select public.submit_coach_observation('00000000-0000-0000-0000-000000000000', '{"a":3}'::jsonb, 'x')$$, 'جلسة غير موجودة');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied($$select public.submit_coach_observation((select id from public.intro_sessions), '{"a":3}'::jsonb, '   ')$$, 'الملخص مطلوب');
select public.submit_coach_observation((select id from public.intro_sessions), '{"eng":4}'::jsonb, 'طفل متفاعل', 'social');
select t.ok((select status = 'completed' from public.intro_sessions), 'اكتملت الجلسة بتسجيل الملاحظات');
select t.ok((select suggested_domain = 'social' from public.coach_observations), 'حُفظ المحور المقترح');
select public.submit_coach_observation((select id from public.intro_sessions), '{"eng":3}'::jsonb, 'تعديل', 'psychological');
select t.ok((select count(*) from public.coach_observations) = 1 and (select summary from public.coach_observations) = 'تعديل', 'التعديل بعد الاكتمال يحدّث ولا يكرّر');

-- ٥) خصوصية ملاحظات المدرب
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.coach_observations) = 0, 'ولي الأمر لا يرى ملاحظات المدرب الخام');
select t.ok((select count(*) from public.intro_sessions where status = 'completed') = 1, 'لكنه يرى حالة جلسته');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.ok((select count(*) from public.coach_observations) = 1, 'الإدارة ترى الملاحظات');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.coach_observations) = 0, 'مدرب آخر لا يرى الملاحظات');

-- ٦) بعد الاكتمال: لا طلب جديد، وإعادة الجدولة مرفوضة
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.request_intro_session('00000000-0000-0000-0000-0000000c0001')$$, 'لا جلسة تعريفية ثانية بعد الاكتمال');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied($$select public.admin_update_intro_session((select id from public.intro_sessions), 'cancelled', null, null, null)$$, 'الجلسة المنتهية لا تُلغى');

-- ٧) إلغاء وإعادة طلب
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select public.request_intro_session('00000000-0000-0000-0000-0000000c0002');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.admin_update_intro_session((select id from public.intro_sessions where child_id = '00000000-0000-0000-0000-0000000c0002'), 'cancelled', null, null, null);
select t.ok((select status = 'cancelled' from public.intro_sessions where child_id = '00000000-0000-0000-0000-0000000c0002'), 'الإدارة تلغي الطلب');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select public.request_intro_session('00000000-0000-0000-0000-0000000c0002');
select t.ok((select count(*) from public.intro_sessions where child_id = '00000000-0000-0000-0000-0000000c0002') = 2, 'بعد الإلغاء يمكن طلب جديد');

select t.as_service();
\echo ✅ اكتملت اختبارات التقييم التعريفي والجلسة التعريفية
