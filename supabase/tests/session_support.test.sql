-- اختبارات: التأجيل، البلاغات، تقييم الجلسة، مراجعة الجودة، نقاط الجلسة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- ── مستخدمون ────────────────────────────────────────────────
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000a0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000a0005', 'adm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0006', 'sup0@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0007', 'kid@students.test', '{}');

update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000a0003', '00000000-0000-0000-0000-0000000a0004');
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000a0007';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-0000000b0b01', 'تشغيل',
   array['canManageEnrollments', 'canManageIncidents', 'canReviewQuality', 'canViewReports']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-0000000b0b01'
  where id = '00000000-0000-0000-0000-0000000a0005';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a0006';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years 3 months')::date, '00000000-0000-0000-0000-0000000a0007'),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000a0002', 'طفل ٢', (current_date - interval '7 years 3 months')::date, null);

insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000a0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000a0004', 'مدرب ٢', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, 'psychological', 'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);

-- E1 (طفل ١ مع مدرب ١) و E2 (طفل ٢ مع مدرب ١ أيضًا: لاختبار التعارض)
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001'),
  ('00000000-0000-0000-0000-0000000e0002', '00000000-0000-0000-0000-0000000a0002', '00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001');
update public.enrollments set status = 'active';

-- مواعيد E1
update public.sessions set status = 'scheduled', scheduled_at = now() - interval '2 hours'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1;
update public.sessions set status = 'scheduled', scheduled_at = now() + interval '2 hours'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2;
update public.sessions set status = 'scheduled', scheduled_at = now() + interval '5 days'   where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3;
update public.sessions set status = 'scheduled', scheduled_at = now() + interval '12 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 4;
update public.sessions set status = 'scheduled', scheduled_at = now() + interval '19 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 5;
update public.sessions set status = 'scheduled', scheduled_at = now() + interval '26 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 6;
update public.sessions set status = 'scheduled', scheduled_at = now() - interval '3 hours'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 7;
-- جلسة لمدرب ١ في E2 عند لحظة محددة (للتعارض)
select (date_trunc('minute', now()) + interval '8 days') as conflict_at \gset
update public.sessions set status = 'scheduled', scheduled_at = :'conflict_at'::timestamptz
  where enrollment_id = '00000000-0000-0000-0000-0000000e0002' and position = 1;

select s.id as s1 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1 \gset
select s.id as s2 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2 \gset
select s.id as s3 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3 \gset
select s.id as s4 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 4 \gset
select s.id as s5 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 5 \gset
select s.id as s6 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 6 \gset
select s.id as s7 from public.sessions s where s.enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 7 \gset

-- ═══ طلبات التأجيل ═════════════════════════════════════════
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.request_session_change(:'s3'::uuid, now() + interval '7 days', 'ظرف عائلي') as id1 \gset
select t.ok(:'id1' is not null, 'ولي الأمر يطلب تغيير موعد جلسة بعيدة');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0005') = 1, 'الإدارة المخوَّلة تُشعَر بالطلب');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0006') = 0, 'إداري بلا الصلاحية لا يُشعَر');

select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '7 days', 'سبب') $q$, :'s2'),
  'لا تأجيل قبل الجلسة بأقل من 24 ساعة');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '7 days', 'ب') $q$, :'s4'),
  'السبب مطلوب');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '2 hours', 'سبب') $q$, :'s4'),
  'الموعد المقترح يجب أن يكون بعد 24 ساعة');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '9 days', 'سبب') $q$, :'s3'),
  'طلب معلّق واحد لكل جلسة');
select t.denied($q$ insert into public.session_change_requests (session_id, requester_id, requester_role, proposed_at, reason)
  values ((select id from public.sessions limit 1), '00000000-0000-0000-0000-0000000a0001', 'guardian', now() + interval '9 days', 'سبب') $q$,
  'لا إدخال مباشر في طلبات التأجيل');

select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '7 days', 'سبب') $q$, :'s4'),
  'ولي أمر آخر لا يطلب تأجيل جلسة غيره');

-- حدّ المرتين (المعلّق والموافَق عليه يُحسبان؛ الملغى والمرفوض لا)
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.request_session_change(:'s4'::uuid, now() + interval '14 days', 'سبب ثانٍ') as id2 \gset
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '21 days', 'ثالث') $q$, :'s5'),
  'لا يتجاوز ولي الأمر مرتين في التسجيل');
select public.cancel_session_change(:'id2'::uuid);
select public.request_session_change(:'s5'::uuid, now() + interval '20 days', 'بديل') as id3 \gset
select t.ok(:'id3' is not null, 'الطلب الملغى لا يُحسب من المرتين');
select t.denied(format($q$ select public.request_session_change(%L::uuid, now() + interval '27 days', 'مرة ثالثة') $q$, :'s6'),
  'المعلّق يُحسب (s3 وs5)');

-- القرار: غير المخوَّل مرفوض
select t.denied(format($q$ select public.decide_session_change(%L::uuid, true) $q$, :'id3'), 'ولي الأمر لا يبتّ في طلبه');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.denied(format($q$ select public.decide_session_change(%L::uuid, true) $q$, :'id3'), 'إداري بلا canManageEnrollments لا يبتّ');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($q$ select public.decide_session_change(%L::uuid, true) $q$, :'id3'), 'المدرب لا يبتّ');

select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.decide_session_change(:'id1'::uuid, false, 'الموعد غير متاح');
select t.ok((select status from public.session_change_requests where id = :'id1'::uuid) = 'rejected', 'الرفض يسجَّل');
select t.denied(format($q$ select public.decide_session_change(%L::uuid, true) $q$, :'id1'), 'لا بتّ مرتين');

-- بعد الرفض يتحرر رصيد ولي الأمر: يطلب لـs6 موعدًا يتعارض مع جلسة مدرب ١ في E2
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.request_session_change(:'s6'::uuid, :'conflict_at'::timestamptz, 'موعد مقترح') as id4 \gset
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied(format($q$ select public.decide_session_change(%L::uuid, true) $q$, :'id4'), 'لا موافقة على موعد يتعارض مع جلسة المدرب');
select public.decide_session_change(:'id3'::uuid, true, null);
select t.ok((select status from public.sessions where id = :'s5'::uuid) = 'scheduled', 'الموافقة تحدّث الجلسة');
select t.ok(abs(extract(epoch from ((select scheduled_at from public.sessions where id = :'s5'::uuid) - (select proposed_at from public.session_change_requests where id = :'id3'::uuid)))) < 1, 'الموعد الجديد = المقترح');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0003' and title = 'تغيّر موعد جلسة') = 1, 'المدرب يُشعَر بتغيّر الموعد');

-- المدرب: لا حدّ على طلباته
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.request_session_change(:'s3'::uuid, now() + interval '9 days', 'ظرف للمدرب') as i1 \gset
select public.request_session_change(:'s4'::uuid, now() + interval '15 days', 'ظرف ثانٍ') as i2 \gset
select t.ok(:'i1' is not null and :'i2' is not null, 'المدرب بلا حدّ على طلبات التأجيل');

-- الرؤية
select t.ok((select count(*) from public.session_change_requests) >= 5, 'المدرب يرى طلبات جلساته (طلبات الولي وطلباته)');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.ok((select count(*) from public.session_change_requests) = 0, 'ولي أمر آخر لا يرى الطلبات');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.session_change_requests) = 0, 'إداري بلا صلاحية لا يرى الطلبات');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.ok((select count(*) from public.session_change_requests) >= 6, 'الإداري المخوَّل يرى الكل');

-- ═══ البلاغات ══════════════════════════════════════════════
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.report_incident(:'s3'::uuid, 'technical', 'normal', 'انقطع الصوت أثناء الجلسة السابقة') as inc1 \gset
select public.report_incident(:'s3'::uuid, 'child_safety', 'normal', 'لاحظت أمرًا مقلقًا في سلوك') as inc2 \gset
select public.report_incident(:'s3'::uuid, 'wellbeing_concern', 'normal', 'طفلي بدا حزينًا جدًا بعد الجلسة') as inc3 \gset
select t.ok((select severity from public.session_incidents where id = :'inc1'::uuid) = 'normal', 'بلاغ تقني عادي يبقى عاديًا');
select t.ok((select severity from public.session_incidents where id = :'inc2'::uuid) = 'urgent', 'سلامة الطفل عاجل دائمًا ولو اختير عادي');
select t.ok((select severity from public.session_incidents where id = :'inc3'::uuid) = 'urgent', 'القلق على الطفل عاجل دائمًا');
select t.denied(format($q$ select public.report_incident(%L::uuid, 'other', 'normal', 'قصير') $q$, :'s3'), 'وصف قصير مرفوض');
update public.session_incidents set status = 'resolved';
select t.ok((select count(*) from public.session_incidents where status = 'resolved') = 0, 'ولي الأمر لا يغلق البلاغات (لا صفوف متأثرة)');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.denied(format($q$ select public.report_incident(%L::uuid, 'other', 'normal', 'بلاغ على جلسة غيري') $q$, :'s3'), 'ولي أمر آخر لا يبلّغ عن جلسة غيره');

select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.report_incident(:'s3'::uuid, 'conduct', 'normal', 'سلوك غير لائق من الطالب في الجلسة') as inc4 \gset

select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0005' and title = 'بلاغ عاجل') = 2, 'الإدارة تُشعَر بالبلاغات العاجلة');

-- الرؤية: البلاغ سرّي
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.session_incidents) = 3, 'ولي الأمر يرى بلاغاته فقط');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.session_incidents) = 1, 'المدرب يرى بلاغه فقط (لا يرى بلاغات ولي الأمر)');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.session_incidents) = 0, 'إداري بلا canManageIncidents لا يرى البلاغات');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.ok((select count(*) from public.session_incidents) = 4, 'الإداري المخوَّل يرى كل البلاغات');

-- معالجة البلاغ
update public.session_incidents set status = 'in_progress' where id = :'inc2'::uuid;
update public.session_incidents set status = 'resolved', resolution_note = 'تمت المتابعة مع الأسرة' where id = :'inc2'::uuid;
select t.ok((select resolved_by from public.session_incidents where id = :'inc2'::uuid) = '00000000-0000-0000-0000-0000000a0005', 'التوقيع من الخادم: من أغلق البلاغ');
select t.ok((select resolved_at from public.session_incidents where id = :'inc2'::uuid) is not null, 'وقت الإغلاق من الخادم');
update public.session_incidents set status = 'open' where id = :'inc2'::uuid;
select t.ok((select resolved_by from public.session_incidents where id = :'inc2'::uuid) is null, 'إعادة الفتح تمسح بيانات الإغلاق');
select t.denied(format($q$ update public.session_incidents set description = 'تعديل النص' where id = %L::uuid $q$, :'inc2'), 'لا يُعدَّل نص البلاغ حتى من الإدارة');
select t.denied(format($q$ update public.session_incidents set severity = 'normal' where id = %L::uuid $q$, :'inc2'), 'لا يُخفَّض تصنيف الخطورة');

-- ═══ تقرير الجلسة ونقاطها ══════════════════════════════════
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.submit_session_report(:'s1'::uuid, 'present', 'met', 4::smallint, 'ملخص', 'توصية');
select public.submit_session_report(:'s7'::uuid, 'absent');
select t.as_service();
select t.ok(public.child_points('00000000-0000-0000-0000-0000000c0001') = 20, 'حضور الطفل يمنحه نقاط إكمال الجلسة (20) والغياب لا يمنح');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.submit_session_report(:'s1'::uuid, 'present', 'met', 5::smallint, 'ملخص معدّل');
select t.as_service();
select t.ok(public.child_points('00000000-0000-0000-0000-0000000c0001') = 20, 'تعديل التقرير لا يمنح نقاطًا مرة ثانية');

-- ═══ تقييم الجلسة ══════════════════════════════════════════
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied(format($q$ select public.submit_session_feedback(%L::uuid, 5::smallint, 5::smallint, true) $q$, :'s3'),
  'لا تقييم لجلسة لم تكتمل');
select t.denied(format($q$ select public.submit_session_feedback(%L::uuid, 6::smallint, 5::smallint, true) $q$, :'s1'),
  'قيمة تقييم خارج 1..5 مرفوضة');
select public.submit_session_feedback(:'s1'::uuid, 5::smallint, 4::smallint, true, 'أحببت الجلسة') as fb1 \gset
select t.ok(:'fb1' is not null, 'الطفل يقيّم جلسة مكتملة');
select t.ok(public.child_points('00000000-0000-0000-0000-0000000c0001') = 25, 'نقاط تقييم الطفل (+5)');
select t.denied(format($q$ select public.submit_session_feedback(%L::uuid, 5::smallint, 4::smallint, true) $q$, :'s1'),
  'لا تقييم ثانٍ من نفس الجهة لنفس الجلسة');

select t.as_user('00000000-0000-0000-0000-0000000a0001');
select public.submit_session_feedback(:'s1'::uuid, 4::smallint, 5::smallint, true, 'جلسة جيدة') as fb2 \gset
select t.ok(:'fb2' is not null, 'ولي الأمر يقيّم الجلسة أيضًا');
select t.ok(public.child_points('00000000-0000-0000-0000-0000000c0001') = 25, 'تقييم ولي الأمر لا يمنح الطفل نقاطًا');

select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.denied(format($q$ select public.submit_session_feedback(%L::uuid, 5::smallint, 5::smallint, true) $q$, :'s1'),
  'ولي أمر آخر لا يقيّم');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($q$ select public.submit_session_feedback(%L::uuid, 5::smallint, 5::smallint, true) $q$, :'s1'),
  'المدرب لا يقيّم جلسته');

-- الرؤية
select t.ok((select count(*) from public.session_feedback) = 0, 'المدرب لا يقرأ تقييمات جلساته');
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.ok((select count(*) from public.session_feedback) = 1, 'الطفل يرى تقييمه');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.session_feedback) = 0, 'إداري بلا صلاحية لا يرى التقييمات');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.ok((select count(*) from public.session_feedback) = 2, 'الإداري المخوَّل يرى التقييمات');

-- ═══ مراجعة الجودة ═════════════════════════════════════════
insert into public.session_qa_reviews (session_id, reviewer_id, score, notes)
  values (:'s1'::uuid, '00000000-0000-0000-0000-0000000a0005', 4, 'جلسة منظمة');
select t.ok((select count(*) from public.session_qa_reviews) = 1, 'مشرف الجودة يسجل مراجعة');
select t.denied(format($q$ insert into public.session_qa_reviews (session_id, reviewer_id, score) values (%L::uuid, '00000000-0000-0000-0000-0000000a0006', 3) $q$, :'s1'),
  'لا مراجعة باسم مراجع آخر');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.session_qa_reviews) = 0, 'المدرب لا يرى مراجعات الجودة');
select t.denied(format($q$ insert into public.session_qa_reviews (session_id, reviewer_id, score) values (%L::uuid, '00000000-0000-0000-0000-0000000a0003', 5) $q$, :'s1'),
  'المدرب لا يكتب مراجعة جودة');

select t.as_service();
\echo ✅ اكتملت اختبارات دعم الجلسات
