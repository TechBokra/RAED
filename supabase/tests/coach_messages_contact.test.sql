-- يختبر: رسالتي من المدرب، مراسلة ولي الأمر والمدرب، كشف بيانات التواصل، الحدّ اليومي، الإخفاء، وتقدّم الطفل.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- ١) كشف بيانات التواصل الخارجي
select t.ok(public.contains_contact_info('كلمني على 01012345678'), 'رقم هاتف متصل');
select t.ok(public.contains_contact_info('رقمي 010 1234 5678 اتصل'), 'رقم بمسافات');
select t.ok(public.contains_contact_info('ابعت على test@example.com'), 'بريد');
select t.ok(public.contains_contact_info('زر https://x.example/abc'), 'رابط');
select t.ok(public.contains_contact_info('كلمنا واتساب'), 'اسم قناة خارجية');
select t.ok(public.contains_contact_info('instagram'), 'قناة بالإنجليزية');
select t.ok(not public.contains_contact_info('الجلسة يوم 12-11-2026 الساعة 5:30 مساءً'), 'تاريخ ووقت عاديان');
select t.ok(not public.contains_contact_info('أحسنتَ! أكملتَ 3 تحديات متتالية، واصل يا بطل'), 'نص تشجيع عادي');
select t.ok(not public.contains_contact_info('ممكن نأجل الجلسة القادمة؟'), 'سؤال عادي');

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000f0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000f0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000f0005', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0006', 'kid@students.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0007', 'sup0@example.test', '{}');
update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000f0003', '00000000-0000-0000-0000-0000000f0004');
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000f0006';
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000f0005';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000f0007';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0001', 'طفل ١', (current_date - interval '7 years')::date, '00000000-0000-0000-0000-0000000f0006'),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000f0002', 'طفل ٢', (current_date - interval '8 years')::date, null);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000f0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000f0004', 'مدرب ٢', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, case when n % 2 = 1 then 'psychological' else 'social' end::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);

insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000c0001',
   '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001'),
  ('00000000-0000-0000-0000-0000000e0002', '00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000c0002',
   '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0002');

-- اشتراك غير فعّال: لا رسائل
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'مرحبا')$$, 'لا مراسلة قبل تفعيل الاشتراك');
select t.as_service();
update public.enrollments set status = 'active' where id in ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000e0002');

-- ٢) رسالتي من المدرب
select t.as_user('00000000-0000-0000-0000-0000000f0004');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'أحسنت يا بطل')$$, 'مدرب آخر لا يكتب لطفل غيره');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'أنا ولي الأمر')$$, 'ولي الأمر لا يكتب رسالة المدرب');
select t.as_user('00000000-0000-0000-0000-0000000f0003');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', '   ')$$, 'رسالة فارغة');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', repeat('ا', 501))$$, 'رسالة أطول من 500');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'كلمني على 01012345678')$$, 'لا أرقام هاتف في رسالة الطفل');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'ابعتلي على واتساب')$$, 'لا قنوات خارجية في رسالة الطفل');
select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'أحسنت يا بطل! أنا فخور بتقدمك هذا الأسبوع.');
select t.ok((select count(*) from public.coach_messages) = 1, 'رُسلت رسالة الأسبوع');
-- تعديل الرسالة نفسها في الأسبوع نفسه لا يكرّرها
select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'أحسنت يا بطل! واصل تحدياتك اليومية.');
select t.ok((select count(*) from public.coach_messages) = 1 and (select body like '%واصل تحدياتك%' from public.coach_messages), 'تعديل بدل التكرار');
select t.denied($$insert into public.coach_messages (enrollment_id, child_id, week_start, body) values ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000c0001', date '2026-11-07', 'x')$$, 'لا إدراج مباشر');

select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000f0006' and link = '/student/message') = 1, 'الطفل يُبلَّغ مرة واحدة');

-- الرؤية
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select count(*) from public.coach_messages) = 1, 'الطفل يرى رسالته');
select t.ok((select read_at is null from public.coach_messages), 'غير مقروءة بعد');
select public.mark_coach_message_read((select id from public.coach_messages));
select t.ok((select read_at is not null from public.coach_messages), 'الطفل يعلّمها مقروءة');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.ok((select count(*) from public.coach_messages) = 1, 'ولي الأمر يرى رسالة طفله (شفافية)');
select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.ok((select count(*) from public.coach_messages) = 0, 'ولي أمر آخر لا يراها');
select t.as_user('00000000-0000-0000-0000-0000000f0004');
select t.ok((select count(*) from public.coach_messages) = 0, 'مدرب آخر لا يراها');
select t.as_user('00000000-0000-0000-0000-0000000f0007');
select t.ok((select count(*) from public.coach_messages) = 0, 'مشرف بلا صلاحية لا يراها');
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select t.ok((select count(*) from public.coach_messages) = 1, 'الإدارة ترى');

-- ولي الأمر لا يعلّمها مقروءة بدل الطفل
select t.as_service();
update public.coach_messages set read_at = null;
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select public.mark_coach_message_read((select id from public.coach_messages));
select t.as_service();
select t.ok((select read_at is null from public.coach_messages), 'ولي الأمر لا يعلّمها مقروءة');

-- ٣) مراسلة ولي الأمر والمدرب
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', '   ')$$, 'رسالة فارغة');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'ابعتلي رقمك 01012345678')$$, 'لا أرقام في المراسلة');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'مرحبا', 'weird')$$, 'نوع غير صالح');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0002', 'مرحبا')$$, 'لا مراسلة في اشتراك غيرك');
select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'هل يمكن أن نتحدث عن تركيز ابني في الجلسات؟');
select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'أرغب في لقاء قصير هذا الأسبوع', 'meeting_request');
select t.ok((select count(*) from public.trainer_messages where enrollment_id = '00000000-0000-0000-0000-0000000e0001') = 2, 'رسالتان وطلب لقاء');

select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000f0003' and link = '/instructor/messages/00000000-0000-0000-0000-0000000e0001') = 2, 'المدرب يُبلَّغ');

select t.as_user('00000000-0000-0000-0000-0000000f0004');
select t.ok((select count(*) from public.trainer_messages) = 0, 'مدرب آخر لا يرى المحادثة');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'تدخل')$$, 'مدرب آخر لا يراسل');
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select count(*) from public.trainer_messages) = 0, 'الطفل لا يرى مراسلات والده');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'مرحبا')$$, 'الطفل لا يراسل');

select t.as_user('00000000-0000-0000-0000-0000000f0003');
select t.ok((select count(*) from public.trainer_messages) = 2, 'المدرب المسند يرى المحادثة');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'أحجز لقاء', 'meeting_request')$$, 'طلب اللقاء من ولي الأمر فقط');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'كلمني على test@example.com')$$, 'لا بريد من المدرب');
select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'أهلًا، يسعدني اللقاء يوم الخميس بعد الجلسة.');
select public.mark_trainer_thread_read('00000000-0000-0000-0000-0000000e0001');
select t.as_service();
select t.ok((select count(*) from public.trainer_messages where sender = 'guardian' and read_at is not null) = 2, 'قراءة المدرب تعلّم رسائل ولي الأمر');
select t.ok((select count(*) from public.trainer_messages where sender = 'instructor' and read_at is null) = 1, 'ردّ المدرب لم يُقرأ بعد');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000f0001' and link = '/account/messages/00000000-0000-0000-0000-0000000e0001') = 1, 'ولي الأمر يُبلَّغ بالردّ');

select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.ok((select count(*) from public.trainer_messages) = 0, 'ولي أمر آخر لا يرى');
select t.as_user('00000000-0000-0000-0000-0000000f0007');
select t.ok((select count(*) from public.trainer_messages) = 0, 'مشرف بلا صلاحية لا يرى');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.ok((select count(*) from public.trainer_messages) = 3, 'ولي الأمر يرى محادثته كاملة');
update public.trainer_messages set body = 'تعديل' where sender = 'guardian';
delete from public.trainer_messages;
select t.as_service();
select t.ok((select count(*) from public.trainer_messages where body = 'تعديل') = 0 and (select count(*) from public.trainer_messages) = 3, 'لا تعديل ولا حذف مباشر (RLS بلا سياسة كتابة)');

-- ٤) الحدّ اليومي (20 رسالة لكل طرف)
select t.as_service();
insert into public.trainer_messages (enrollment_id, guardian_id, instructor_id, sender, body)
select '00000000-0000-0000-0000-0000000e0002', '00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000b0002', 'guardian', 'رسالة ' || n
from generate_series(1, 20) n;
select t.as_user('00000000-0000-0000-0000-0000000f0002');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0002', 'الحادية والعشرون')$$, 'الحدّ اليومي');

-- ٥) الإخفاء
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($$select public.admin_set_message_hidden('trainer', (select id from public.trainer_messages limit 1), true)$$, 'ولي الأمر لا يخفي');
select t.as_user('00000000-0000-0000-0000-0000000f0007');
select t.denied($$select public.admin_set_message_hidden('trainer', (select id from public.trainer_messages limit 1), true)$$, 'مشرف بلا صلاحية لا يخفي');
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select public.admin_set_message_hidden('trainer', (select id from public.trainer_messages where kind = 'meeting_request'), true);
select public.admin_set_message_hidden('coach', (select id from public.coach_messages), true);
select t.denied($$select public.admin_set_message_hidden('x', gen_random_uuid(), true)$$, 'نوع مجهول');
select t.denied($$select public.admin_set_message_hidden('coach', gen_random_uuid(), true)$$, 'رسالة غير موجودة');
select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity in ('trainer_messages', 'coach_messages')) = 2, 'الإخفاء يُسجَّل في التدقيق');
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.ok((select count(*) from public.trainer_messages where kind = 'meeting_request') = 0, 'المخفية تختفي عن ولي الأمر');
select t.ok((select count(*) from public.coach_messages) = 0, 'المخفية تختفي عن الأطفال وأوليائهم');
select t.as_user('00000000-0000-0000-0000-0000000f0003');
select t.denied($$select public.send_coach_message('00000000-0000-0000-0000-0000000e0001', 'محاولة تعديل مخفية')$$, 'لا تعديل لرسالة مخفية');
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select public.admin_set_message_hidden('coach', (select id from public.coach_messages), false);
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select count(*) from public.coach_messages) = 1, 'إعادة الإظهار');

-- ٦) تقدّم الطفل
select t.as_service();
update public.sessions set status = 'completed', scheduled_at = now() - interval '13 days' where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1;
update public.sessions set status = 'completed', scheduled_at = now() - interval '6 days' where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2;
update public.sessions set status = 'missed_student', scheduled_at = now() - interval '3 days' where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3;
insert into public.session_reports (session_id, instructor_id, attendance, objectives_met, participation) values
  ((select id from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1), '00000000-0000-0000-0000-0000000b0001', 'present', 'met', 5),
  ((select id from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2), '00000000-0000-0000-0000-0000000b0001', 'present', 'partial', 3),
  ((select id from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3), '00000000-0000-0000-0000-0000000b0001', 'absent', null, null);

insert into public.challenge_items (id, domain, age_band, type, prompt, options) values
  ('00000000-0000-0000-0000-0000000aa001', 'psychological', '6-9', 'true_false', 'صح أم خطأ؟', '[{"id":"true","text":"صح"},{"id":"false","text":"خطأ"}]');
insert into public.challenge_assignments (child_id, enrollment_id, item_id, assigned_for, status, answered_at, response, is_correct, points_awarded)
select '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000aa001',
       public.cairo_today() - g, 'answered', now() - (g || ' days')::interval, '{"choice":"true"}'::jsonb, g <> 1, 10
from generate_series(0, 2) g;
insert into public.points_ledger (child_id, points, source_type, source_id)
  values ('00000000-0000-0000-0000-0000000c0001', 30, 'manual', 'p1');

-- الطفل: بلا مفتاح review (لا درجات سلبية)
select t.as_user('00000000-0000-0000-0000-0000000f0006');
select t.ok((select public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'review') is null, 'الطفل لا يُعاد له review');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'enrollment' ->> 'sessions_completed')::int = 2), 'جلستان مكتملتان');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'enrollment' ->> 'sessions_planned')::int = 12), 'خطة 12 جلسة');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'challenges' ->> 'streak')::int = 3), 'سلسلة 3 أيام');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'challenges' ->> 'answered')::int = 3), '3 تحديات مُجابة');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') ->> 'points_total')::int = 30), 'مجموع النقاط');
select t.ok((select jsonb_array_length(public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'challenges' -> 'weeks') = 8), 'ثمانية أسابيع');
select t.ok((select jsonb_array_length(public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'domains') = 2), 'مجالان في الاشتراك');
select t.denied($$select public.child_progress('00000000-0000-0000-0000-0000000c0002')$$, 'الطفل لا يرى تقدّم غيره');

-- ولي الأمر والمدرب والإدارة: مع review
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'review' ->> 'present')::int = 2 and (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'review' ->> 'absent')::int = 1), 'ولي الأمر يرى الحضور والغياب');
select t.denied($$select public.child_progress('00000000-0000-0000-0000-0000000c0002')$$, 'ولي الأمر لا يرى طفل غيره');
select t.as_user('00000000-0000-0000-0000-0000000f0003');
select t.ok((select (public.child_progress('00000000-0000-0000-0000-0000000c0001') -> 'review' ->> 'objectives_met')::int = 1), 'المدرب المسند يرى');
select t.as_user('00000000-0000-0000-0000-0000000f0004');
select t.denied($$select public.child_progress('00000000-0000-0000-0000-0000000c0001')$$, 'مدرب آخر لا يرى');
select t.as_user('00000000-0000-0000-0000-0000000f0005');
select t.ok((select public.child_progress('00000000-0000-0000-0000-0000000c0001') is not null), 'الإدارة ترى');
select t.as_anon();
select t.denied($$select public.child_progress('00000000-0000-0000-0000-0000000c0001')$$, 'الزائر لا يرى');
select t.denied($$select public.send_trainer_message('00000000-0000-0000-0000-0000000e0001', 'x')$$, 'الزائر لا يراسل');

select t.as_service();
\echo ✅ اكتملت اختبارات الرسائل والتواصل وتقدّم الطفل
