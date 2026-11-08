-- اختبارات: التغذية بالملفات — سجل الدفعات، والتحقق أن مسارات الكتابة التي يستعملها التطبيق مفتوحة لمدير المحتوى فقط.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0005', 'other@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']),
  ('00000000-0000-0000-0000-00000000b0b2', 'مالية', array['canViewReports']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b2'
  where id = '00000000-0000-0000-0000-0000000f0005';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000f0001', 'طفل', (current_date - interval '7 years 3 months')::date);
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e1001', 'imp-6-9', 'برنامج', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (id, program_id, position, domain, title, main_goal, status, approved_at) values
  ('00000000-0000-0000-0000-0000000b5001', '00000000-0000-0000-0000-0000000e1001', 1, 'psychological', 'جلسة 1', 'هدف 1', 'approved', now());
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000a1001', '00000000-0000-0000-0000-0000000e1001', 'خطة', 1, 1, 100, false);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status)
  values ('00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000a1001', 'pending_payment');

-- تحدٍّ منشور مسنَد لطفل + تحدٍّ مسودة غير مسنَد
insert into public.challenge_items (id, domain, age_band, program_session_id, type, prompt, options, status, reviewed_by, reviewed_at) values
  ('00000000-0000-0000-0000-0000000c0001', 'psychological', '6-9', '00000000-0000-0000-0000-0000000b5001', 'mcq', 'تحدٍّ مسنَد', '[{"id":"a","label":"س"},{"id":"b","label":"ص"}]', 'draft', null, null),
  ('00000000-0000-0000-0000-0000000c0002', 'psychological', '6-9', '00000000-0000-0000-0000-0000000b5001', 'mcq', 'تحدٍّ حر', '[{"id":"a","label":"س"},{"id":"b","label":"ص"}]', 'draft', null, null);
insert into public.challenge_answer_keys (item_id, correct) values
  ('00000000-0000-0000-0000-0000000c0001', '{"choice":"a"}'), ('00000000-0000-0000-0000-0000000c0002', '{"choice":"b"}');
update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
  where id = '00000000-0000-0000-0000-0000000c0001';
insert into public.challenge_assignments (child_id, enrollment_id, item_id, assigned_for)
  values ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000c0001', public.cairo_today());

-- ── سجل الدفعات ─────────────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0004');
insert into public.content_imports (id, created_by, file_name, payload, summary)
  values ('00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000f0004', 'محتوى.xlsx', '{"sheets":[]}', '{"kinds":[]}');
do $$
begin
  perform t.ok((select count(*) from public.content_imports) = 1, 'مدير المحتوى يسجّل دفعة ويقرؤها');
end $$;
select t.denied($q$ insert into public.content_imports (created_by, file_name) values ('00000000-0000-0000-0000-0000000f0005', 'منتحل.xlsx') $q$, 'لا تُسجَّل دفعة باسم مستخدم آخر');
update public.content_imports set status = 'applied', applied_at = now(), payload = '{}' where id = '00000000-0000-0000-0000-0000000a0001';
do $$
begin
  perform t.ok((select status from public.content_imports) = 'applied', 'مدير المحتوى يحدّث حالة الدفعة');
  delete from public.content_imports where id = '00000000-0000-0000-0000-0000000a0001';
  perform t.ok((select count(*) from public.content_imports) = 1, 'الدفعة المطبَّقة لا تُحذف (سجل)');
end $$;
insert into public.content_imports (id, created_by, file_name) values ('00000000-0000-0000-0000-0000000a0002', '00000000-0000-0000-0000-0000000f0004', 'معاينة.csv');
delete from public.content_imports where id = '00000000-0000-0000-0000-0000000a0002';
do $$
begin
  perform t.ok((select count(*) from public.content_imports) = 1, 'المعاينة غير المطبَّقة تُحذف');
end $$;
select t.denied($q$ insert into public.content_imports (created_by, file_name, status) values ('00000000-0000-0000-0000-0000000f0004', 'ت.xlsx', 'applied') $q$, 'دفعة «مطبَّقة» بلا تاريخ تطبيق مرفوضة');

select t.as_user('00000000-0000-0000-0000-0000000f0005');
do $$
begin
  perform t.ok((select count(*) from public.content_imports) = 0, 'إداري بلا صلاحية المحتوى لا يرى الدفعات');
end $$;
select t.denied($q$ insert into public.content_imports (created_by, file_name) values ('00000000-0000-0000-0000-0000000f0005', 'ممنوع.xlsx') $q$, 'إداري بلا صلاحية المحتوى لا يسجّل دفعة');
select t.denied($q$ select public.admin_assigned_challenge_ids(array['00000000-0000-0000-0000-0000000c0001']::uuid[]) $q$, 'دالة المسنَد مغلقة على غير مدير المحتوى');

select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
begin
  perform t.ok((select count(*) from public.content_imports) = 0, 'ولي الأمر لا يرى الدفعات');
end $$;
select t.denied($q$ insert into public.content_imports (created_by, file_name) values ('00000000-0000-0000-0000-0000000f0001', 'ممنوع.xlsx') $q$, 'ولي الأمر لا يسجّل دفعة');

select t.as_anon();
select t.denied($q$ insert into public.content_imports (file_name) values ('ممنوع.xlsx') $q$, 'الزائر لا يسجّل دفعة');

-- ── دالة التحديات المسنَدة ─────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0004');
do $$
declare ids uuid[];
begin
  select array_agg(x) into ids from public.admin_assigned_challenge_ids(array[
    '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000c0002']::uuid[]) x;
  perform t.ok(ids = array['00000000-0000-0000-0000-0000000c0001']::uuid[], 'المسنَد وحده يُعاد (والحر لا)');
end $$;

-- ── مسارات الكتابة التي يستعملها التطبيق (upsert) لمدير المحتوى ──────
insert into public.program_sessions (program_id, position, domain, title, main_goal)
  values ('00000000-0000-0000-0000-0000000e1001', 1, 'psychological', 'عنوان معدّل', 'هدف 1')
  on conflict (program_id, position) do update set title = excluded.title, status = 'draft', approved_by = null, approved_at = null;
do $$
begin
  perform t.ok((select title from public.program_sessions where position = 1) = 'عنوان معدّل' and (select status from public.program_sessions where position = 1) = 'draft',
               'upsert الجلسة يعدّل ويعيدها مسودة');
end $$;

-- تحدٍّ مسنَد منشور: تغيير نصه يحرسه الحارس (الاستيراد يرفضه قبل أن يصل هنا)
select t.denied($q$ update public.challenge_items set prompt = 'نص جديد' where id = '00000000-0000-0000-0000-0000000c0001' $q$, 'تحدٍّ مسنَد منشور لا يُعدَّل نصه');
-- تعديل تحدٍّ غير مسنَد عبر upsert بالمعرّف، ثم مفتاحه
insert into public.challenge_items (id, domain, age_band, program_session_id, type, difficulty, prompt, options)
  values ('00000000-0000-0000-0000-0000000c0002', 'psychological', '6-9', '00000000-0000-0000-0000-0000000b5001', 'mcq', 2, 'نص جديد', '[{"id":"a","label":"س"},{"id":"b","label":"ص"},{"id":"c","label":"ع"}]')
  on conflict (id) do update set prompt = excluded.prompt, difficulty = excluded.difficulty, options = excluded.options, status = 'draft';
insert into public.challenge_answer_keys (item_id, correct, explanation)
  values ('00000000-0000-0000-0000-0000000c0002', '{"choice":"c"}', 'شرح')
  on conflict (item_id) do update set correct = excluded.correct, explanation = excluded.explanation;
do $$
begin
  perform t.ok((select prompt from public.challenge_items where id = '00000000-0000-0000-0000-0000000c0002') = 'نص جديد', 'upsert التحدي بالمعرّف يعدّل');
  perform t.ok((select explanation from public.challenge_answer_keys where item_id = '00000000-0000-0000-0000-0000000c0002') = 'شرح', 'upsert مفتاح الإجابة يعدّل');
end $$;
-- تحدٍّ جديد منشور لا يمرّ بلا مفتاح: الاستيراد يُدخله مسودة دائمًا
insert into public.challenge_items (domain, age_band, program_session_id, type, prompt, options)
  values ('psychological', '6-9', '00000000-0000-0000-0000-0000000b5001', 'sequence', 'رتّب الخطوات', '[{"id":"b","label":"ثانيًا"},{"id":"c","label":"ثالثًا"},{"id":"a","label":"أولًا"}]');
do $$
begin
  perform t.ok((select status from public.challenge_items where prompt = 'رتّب الخطوات') = 'draft', 'التحدي المستورد الجديد مسودة');
end $$;

insert into public.engagement_items (kind, program_session_id, body)
  values ('mission', '00000000-0000-0000-0000-0000000b5001', 'نص المهمة')
  on conflict (kind, program_session_id) do update set body = excluded.body, status = 'draft';
insert into public.engagement_items (kind, program_session_id, body)
  values ('mission', '00000000-0000-0000-0000-0000000b5001', 'نص أحدث')
  on conflict (kind, program_session_id) do update set body = excluded.body;
insert into public.guide_phrases (context, age_band, body, is_active) values ('welcome', '6-9', 'أهلًا يا بطل', false);
insert into public.seasons (name, starts_on, ends_on, message, is_active) values ('موسم الملف', current_date, current_date + 10, 'رسالة', false);
insert into public.badges (code, name, rule, is_active) values ('imp_badge', 'شارة', '{"type":"challenges_completed","count":3}', false)
  on conflict (code) do update set name = excluded.name;
insert into public.faq_items (slug, category, question, answer, points, sort_order, is_published)
  values ('imp-faq', 'general', 'سؤال من ملف؟', 'جواب من ملف.', array['أ','ب'], 1, false)
  on conflict (slug) do update set answer = excluded.answer;
insert into public.offerings (slug, kind, title, age_min, age_max, source, status)
  values ('imp-offering', 'workshop', 'ورشة من ملف', 8, 12, 'ملف استيراد', 'draft')
  on conflict (slug) do update set title = excluded.title;
do $$
begin
  perform t.ok((select body from public.engagement_items) = 'نص أحدث', 'upsert المهمة بالمفتاح (النوع، الجلسة)');
  perform t.ok((select count(*) from public.guide_phrases where body = 'أهلًا يا بطل') = 1, 'إدراج عبارة المرشد');
  perform t.ok((select count(*) from public.seasons where name = 'موسم الملف') = 1, 'إدراج موسم');
  perform t.ok((select count(*) from public.badges where code = 'imp_badge') = 1, 'upsert شارة بالرمز');
  perform t.ok((select count(*) from public.faq_items where slug = 'imp-faq' and not is_published) = 1, 'upsert سؤال شائع موقوفًا');
  perform t.ok((select count(*) from public.offerings where slug = 'imp-offering' and status = 'draft') = 1, 'upsert ورشة مسودة');
end $$;

-- نشر ورشة بلا هدف ولا وصف مرفوض (يتحقق منه الاستيراد قبل الكتابة أيضًا)
select t.denied($q$ update public.offerings set status = 'published' where slug = 'imp-offering' $q$, 'نشر ورشة بلا هدف أو وصف مرفوض');

select t.as_service();
do $$ begin raise notice '✅ content_imports: كل الاختبارات نجحت'; end $$;
