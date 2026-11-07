-- يختبر: ضبط الإشراف، مؤشراته، إلغاء المدرب بإخطار 24 ساعة، التعويض بالتأجيل، توثيق الغياب، تنبيه المشرف، والخصوصية.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000a0002', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000a0003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('00000000-0000-0000-0000-0000000a0004', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('00000000-0000-0000-0000-0000000a0005', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0006', 'qsup@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0007', 'plain@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a0008', 'kid@students.test', '{}');
update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000a0003', '00000000-0000-0000-0000-0000000a0004');
update public.user_profiles set role = 'student' where id = '00000000-0000-0000-0000-0000000a0008';
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000a0005';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-0000000b0b01', 'جودة', array['canReviewQuality']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-0000000b0b01'
  where id = '00000000-0000-0000-0000-0000000a0006';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a0007';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years 3 months')::date, '00000000-0000-0000-0000-0000000a0008'),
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
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('00000000-0000-0000-0000-0000000e0001', '00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001'),
  ('00000000-0000-0000-0000-0000000e0002', '00000000-0000-0000-0000-0000000a0002', '00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001');
update public.enrollments set status = 'active';

-- E1: ج1 بعد 30 ساعة، ثم أسبوعيًا. E2: جلسة لنفس المدرب تقع بعد التأجيل تمامًا على ج2 من E1 (تعارض).
select date_trunc('minute', now()) as base \gset
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + interval '30 hours' where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1;
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + interval '8 days'   where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2;
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + interval '15 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3;
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + interval '22 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 4;
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + interval '15 days'  where enrollment_id = '00000000-0000-0000-0000-0000000e0002' and position = 1;
select id as s1 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 1 \gset
select id as s2 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 2 \gset
select id as s3 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 3 \gset
select id as s4 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 4 \gset
select id as s5 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 5 \gset
select id as s6 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001' and position = 6 \gset
-- طلب تأجيل معلّق من ولي الأمر على ج3 (يجب أن يُلغى بالتأجيل)
insert into public.session_change_requests (session_id, requester_id, requester_role, proposed_at, reason)
values (:'s3'::uuid, '00000000-0000-0000-0000-0000000a0001', 'guardian', :'base'::timestamptz + interval '30 days', 'ظرف');

-- ١) رفض ما لا يجوز
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.denied(format($$select public.instructor_cancel_session(%L::uuid, 'ظرف طارئ')$$, :'s1'), 'مدرب آخر لا يلغي جلسة غيره');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied(format($$select public.instructor_cancel_session(%L::uuid, 'ظرف طارئ')$$, :'s1'), 'ولي الأمر ليس مدربًا');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.instructor_cancel_session(%L::uuid, 'ظ')$$, :'s1'), 'السبب إلزامي');
select t.denied(format($$select public.instructor_cancel_session(%L::uuid, 'ظرف طارئ')$$, :'s5'), 'جلسة بلا موعد لا تُلغى');

-- ٢) إلغاء بإخطار كافٍ: مبرَّر، والجلسة وما بعدها تتأجل أسبوعًا، فلا يخسر الطفل شيئًا
select public.instructor_cancel_session(:'s1'::uuid, 'ظرف عائلي') as kind1 \gset
select t.as_service();
select t.ok(:'kind1' = 'notice', 'إلغاء قبل 24 ساعة = إخطار');
select t.ok((select justified from public.instructor_absences where kind = 'notice') is true, 'إخطار كافٍ ⇒ مبرَّر');
select t.ok((select scheduled_at from public.sessions where id = :'s1'::uuid) = :'base'::timestamptz + interval '30 hours' + interval '7 days', 'ج1 تأجلت أسبوعًا');
select t.ok((select scheduled_at from public.sessions where id = :'s2'::uuid) = :'base'::timestamptz + interval '15 days', 'ج2 تأجلت أسبوعًا');
select t.ok((select scheduled_at from public.sessions where id = :'s4'::uuid) = :'base'::timestamptz + interval '29 days', 'ج4 تأجلت أسبوعًا');
select t.ok((select status::text from public.sessions where id = :'s1'::uuid) = 'scheduled', 'الجلسة تبقى مجدولة لا ملغاة');
select t.ok((select count(*) from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0001') = 12, 'عدد جلسات الطفل كما هو (لا خسارة)');
select t.ok((select status::text from public.session_change_requests where session_id = :'s3'::uuid) = 'cancelled', 'طلب التأجيل المعلّق أُلغي');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0001' and title = 'تأجيل جلسة بسبب المدرب') = 1, 'ولي الأمر أُشعر');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0008' and title = 'تأجيل جلسة') = 1, 'حساب الطفل أُشعر أيضًا');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0005' and title = 'تعارض بعد تأجيل جلسات مدرب') = 1, 'الإدارة نُبّهت للتعارض');
select t.ok((select count(*) from public.notifications where title = 'غياب مدرب غير مبرَّر') = 0, 'لا تنبيه مشرف لغياب مبرَّر');

-- ٣) إلغاء متأخر (أقل من 24 ساعة): مسموح لكنه غير مبرَّر
update public.sessions set scheduled_at = now() + interval '10 hours' where id = :'s3'::uuid;
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.instructor_cancel_session(:'s3'::uuid, 'مرض مفاجئ') as kind2 \gset
select t.as_service();
select t.ok(:'kind2' = 'late', 'إلغاء قبل أقل من 24 ساعة = متأخر');
select t.ok((select justified from public.instructor_absences where kind = 'late') is false, 'المتأخر غير مبرَّر');
select t.ok((select scheduled_at > now() + interval '24 hours' from public.sessions where id = :'s3'::uuid), 'الموعد البديل بعد 24 ساعة على الأقل');
select t.ok((select count(*) from public.notifications where title = 'غياب مدرب غير مبرَّر') = 0, 'غياب واحد غير مبرَّر لا ينبّه المشرف بعد');

-- ٤) عدم حضور تسجّله الإدارة: الثاني غير المبرَّر ينبّه مشرف الجودة
update public.sessions set scheduled_at = now() - interval '2 hours' where id = :'s4'::uuid;
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied(format($$select public.admin_record_instructor_no_show(%L::uuid, 'لم يحضر')$$, :'s4'), 'مشرف بلا صلاحية المدربين لا يسجّل');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.admin_record_instructor_no_show(%L::uuid, 'لم يحضر')$$, :'s4'), 'المدرب لا يسجّل غياب نفسه');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied(format($$select public.admin_record_instructor_no_show(%L::uuid, 'لم يحضر')$$, :'s2'), 'لا عدم حضور لجلسة موعدها لم يحن');
select t.denied(format($$select public.admin_record_instructor_no_show(%L::uuid, 'x')$$, :'s4'), 'الملاحظة إلزامية');
select public.admin_record_instructor_no_show(:'s4'::uuid, 'لم يحضر ولم يخطر');
select t.as_service();
select t.ok((select scheduled_at > now() + interval '24 hours' from public.sessions where id = :'s4'::uuid), 'الجلسة الفائتة أُعيدت بعد 24 ساعة على الأقل');
select t.ok((select count(*) from public.instructor_absences where not justified) = 2, 'غيابان غير مبرَّرين');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0006' and title = 'غياب مدرب غير مبرَّر') = 1, 'مشرف الجودة نُبّه عند الثاني');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0007' and title = 'غياب مدرب غير مبرَّر') = 0, 'من لا يملك صلاحية الجودة لا يُنبَّه');

-- ٥) تبرير الغياب من الإدارة
select id as abs_no_show from public.instructor_absences where kind = 'no_show' \gset
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied(format($$select public.admin_set_absence_justified(%L::uuid, true, 'طارئ')$$, :'abs_no_show'), 'مشرف بلا صلاحية لا يبرّر');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.admin_set_absence_justified(:'abs_no_show'::uuid, true, 'ظرف قاهر');
select t.as_service();
select t.ok((select justified from public.instructor_absences where id = :'abs_no_show'::uuid) is true, 'الإدارة تبرّر الغياب');

-- ٦) الخصوصية والكتابة المباشرة
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.instructor_absences) = 3, 'المدرب يرى غيابه');
select t.denied($$insert into public.instructor_absences (instructor_id, original_scheduled_at, kind, justified, reason) values ('00000000-0000-0000-0000-0000000b0001', now(), 'late', true, 'xxx')$$, 'لا كتابة مباشرة');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.instructor_absences) = 0, 'مدرب آخر لا يرى شيئًا');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.instructor_absences) = 3, 'مشرف الجودة يرى الكل');
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.ok((select count(*) from public.instructor_absences) = 0, 'مشرف بلا صلاحية لا يرى شيئًا');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.instructor_absences) = 0, 'ولي الأمر لا يرى غياب المدربين');
select t.as_anon();
select t.ok((select count(*) from public.instructor_absences) = 0, 'الزائر لا يرى شيئًا');

-- ٧) إعداد الإشراف
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":8,"firstSessionsReviewed":4,"samplePercent":10}')$$, 'بلا صلاحية الإعدادات');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied($$select public.admin_set_quality_setting('other', '{"traineesPerSupervisor":8,"firstSessionsReviewed":4,"samplePercent":10}')$$, 'مفتاح غير مسموح');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":1,"firstSessionsReviewed":4,"samplePercent":10}')$$, 'نسبة أقل من 2 مرفوضة');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":8,"firstSessionsReviewed":11,"samplePercent":10}')$$, 'أول الجلسات أكثر من 10 مرفوضة');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":8,"firstSessionsReviewed":4,"samplePercent":101}')$$, 'عينة أكثر من 100 مرفوضة');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":8.5,"firstSessionsReviewed":4,"samplePercent":10}')$$, 'كسر مرفوض');
select t.denied($$select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":8,"firstSessionsReviewed":4}')$$, 'حقل ناقص مرفوض');

-- ٨) المؤشرات: الافتراضي (8 / 4 / 10%) قبل أي حفظ
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((public.quality_supervision_overview() #>> '{config,traineesPerSupervisor}')::int = 8
        and (public.quality_supervision_overview() #>> '{config,samplePercent}')::int = 10, 'الافتراضي 8 و10%');
select t.ok((public.quality_supervision_overview() ->> 'trainers')::int = 2
        and (public.quality_supervision_overview() ->> 'supervisors')::int = 1
        and (public.quality_supervision_overview() ->> 'supervisorsNeeded')::int = 1, 'مدربان ومشرف واحد يكفي');
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied($$select public.quality_supervision_overview()$$, 'بلا صلاحية الجودة لا مؤشرات');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.quality_supervision_overview()$$, 'ولي الأمر لا يرى المؤشرات');

-- جلستان مكتملتان للمدرب 1 بلا مراجعة
select t.as_service();
update public.sessions set status = 'completed', scheduled_at = now() - interval '10 days' where id = :'s5'::uuid;
update public.sessions set status = 'completed', scheduled_at = now() - interval '9 days'  where id = :'s6'::uuid;
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select (r ->> 'needsFirstReview')::boolean from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0001') is true, 'جلساته الأولى لم تُراجَع');
select t.ok((select (r ->> 'needsFirstReview')::boolean from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0002') is false, 'مدرب بلا جلسات لا يُعلَّم');
select t.ok((select (r ->> 'unjustifiedMonth')::int from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0001') = 1, 'غياب غير مبرَّر واحد بعد التبرير');

-- مراجعة واحدة من أول الجلسات تكفي
insert into public.session_qa_reviews (session_id, reviewer_id, score) values (:'s5'::uuid, '00000000-0000-0000-0000-0000000a0006', 4);
select t.ok((select (r ->> 'needsFirstReview')::boolean from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0001') is false, 'مراجعة واحدة تكفي لأول الجلسات');

-- العينة: أول جلسة فقط نافذة، ونسبة 50%
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.admin_set_quality_setting('quality.supervision', '{"traineesPerSupervisor":2,"firstSessionsReviewed":1,"samplePercent":50}');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((public.quality_supervision_overview() ->> 'supervisorsNeeded')::int = 1, 'مدربان بنسبة 2 ⇒ مشرف واحد');
select t.ok((select (r ->> 'sampleOwed')::int from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0001') = 1, 'مستحق مراجعة عينة واحدة');
insert into public.session_qa_reviews (session_id, reviewer_id, score) values (:'s6'::uuid, '00000000-0000-0000-0000-0000000a0006', 5);
select t.ok((select (r ->> 'sampleOwed')::int from jsonb_array_elements(public.quality_supervision_overview() -> 'rows') r
              where r ->> 'id' = '00000000-0000-0000-0000-0000000b0001') = 0, 'بعد المراجعة لا مستحق');

-- الإعداد غير عام
select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'quality.supervision') = 0, 'الزائر لا يقرأ إعداد الإشراف');
select t.as_service();
select t.ok((select count(*) from public.audit_logs where action = 'instructor_absence') = 3, 'الغياب في التدقيق');
\echo ✅ اكتملت اختبارات الإشراف وغياب المدرب
