-- يختبر: المسار المستقل لمن بلغ 18، قيود المستخدم القاصر، وفك الربط من الإدارة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a1001', 'adult@example.test',
   jsonb_build_object('full_name', 'راشد', 'signup_kind', 'member', 'birth_date', (current_date - interval '18 years' - interval '30 days')::date)),
  ('00000000-0000-0000-0000-0000000a1002', 'teen@example.test',
   jsonb_build_object('full_name', 'مراهق', 'signup_kind', 'member', 'birth_date', (current_date - interval '15 years')::date)),
  ('00000000-0000-0000-0000-0000000a1003', 'g@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000a1004', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000a1005', 'plain@example.test', '{"full_name":"مشرف بلا صلاحية"}');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000a1004';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a1005';

-- برنامجان وخطتان (13–15 و16–18)
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d1001', 'p-13-15', 'برنامج 13–15', '13-15', array['psychological', 'social']::public.content_domain[], true),
  ('00000000-0000-0000-0000-0000000d1002', 'p-16-18', 'برنامج 16–18', '16-18', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select p, n, case when n % 2 = 1 then 'psychological' else 'social' end::public.content_domain, 'جلسة ' || n, 'هدف ' || n, 'approved', now()
  from unnest(array['00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000d1002']::uuid[]) p, generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('00000000-0000-0000-0000-0000000f1001', '00000000-0000-0000-0000-0000000d1001', 'خطة 12', 12, 3, 1000, true),
  ('00000000-0000-0000-0000-0000000f1002', '00000000-0000-0000-0000-0000000d1002', 'خطة 12', 12, 3, 1000, true);

-- ١) القاصر لا يبدأ مسارًا مستقلًا
select t.as_user('00000000-0000-0000-0000-0000000a1002');
select t.denied($$select public.start_independent_member()$$, 'من دون 18 لا مسار مستقل');
select t.as_user('00000000-0000-0000-0000-0000000a1003');
select t.denied($$select public.start_independent_member()$$, 'ولي الأمر لا يبدأ مسار مستخدم');

-- ٢) الراشد يبدأ مساره
select t.as_user('00000000-0000-0000-0000-0000000a1001');
select t.denied($$insert into public.child_profiles (guardian_id, full_name, birth_date) values ('00000000-0000-0000-0000-0000000a1001', 'ابن', date '2012-01-01')$$, 'الراشد لا يضيف أبناء');
select public.start_independent_member();
select t.ok((select guardian_id = account_profile_id from public.child_profiles), 'ملف مستقل: هو نفسه ولي أمره');
select t.denied($$select public.start_independent_member()$$, 'لا بدء مرتين');
select t.denied($$select public.create_member_link_code()$$, 'بعد البدء لا كود ربط');
select t.denied($$select public.preview_member_link('ABCD2345')$$, 'الراشد لا يعاين أكواد غيره');

-- الدوال التي تشترط ولي أمر تقبل الراشد
select public.record_guardian_consents('v1');
select t.ok((select count(*) from public.guardian_consents) = 4, 'الراشد يسجّل موافقاته');
select public.request_data_action('export_data', null, null);
select t.ok((select count(*) from public.data_requests) = 1, 'الراشد يطلب بياناته');

-- اشتراك وتبعاته
insert into public.enrollments (guardian_id, child_id, plan_id)
  select '00000000-0000-0000-0000-0000000a1001', id, '00000000-0000-0000-0000-0000000f1002' from public.child_profiles;
select t.ok((select count(*) from public.enrollments) = 1 and (select status = 'pending_payment' and amount = 1000 from public.enrollments), 'الراشد يشترك بنفسه والمبلغ من الخادم');
select t.ok(cardinality(public.my_enrollment_ids()) = 1, 'اشتراكه ضمن اشتراكاته');

-- القاصر لا يحصل على هذه الصلاحيات
select t.as_user('00000000-0000-0000-0000-0000000a1002');
select t.denied($$select public.record_guardian_consents('v1')$$, 'القاصر لا يسجّل موافقات ولي الأمر');
select t.denied($$select public.request_data_action('export_data', null, null)$$, 'القاصر لا يطلب بيانات');

-- ٣) ربط القاصر بولي أمر ثم فك الربط
create temp table codes (code text);
grant all on codes to public;
insert into codes select public.create_member_link_code() ->> 'code';
select t.as_user('00000000-0000-0000-0000-0000000a1003');
select t.ok((public.redeem_member_link((select code from codes)) ->> 'status') = 'ok', 'ربط القاصر بولي أمره');
insert into public.enrollments (guardian_id, child_id, plan_id)
  select '00000000-0000-0000-0000-0000000a1003', id, '00000000-0000-0000-0000-0000000f1001'
    from public.child_profiles where account_profile_id = '00000000-0000-0000-0000-0000000a1002';
select t.ok((select count(*) from public.enrollments) = 1, 'ولي الأمر يشترك له');

select t.as_user('00000000-0000-0000-0000-0000000a1003');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1002', 'سبب كافٍ')$$, 'ولي الأمر لا يفك الربط');
select t.as_user('00000000-0000-0000-0000-0000000a1005');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1002', 'سبب كافٍ')$$, 'مشرف بلا صلاحية لا يفك');

select t.as_user('00000000-0000-0000-0000-0000000a1004');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1002', '  ')$$, 'السبب إلزامي');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1002', 'سبب كافٍ')$$, 'لا فك مع اشتراك جارٍ');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1001', 'سبب كافٍ')$$, 'لا فك لمسار مستقل');
select t.denied($$select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1003', 'سبب كافٍ')$$, 'حساب غير مرتبط');

select t.as_service();
update public.enrollments set status = 'cancelled' where guardian_id = '00000000-0000-0000-0000-0000000a1003';

select t.as_user('00000000-0000-0000-0000-0000000a1004');
select public.admin_unlink_member('00000000-0000-0000-0000-0000000a1002', 'ربط بالخطأ بولي أمر غير صحيح');
select t.as_service();
select t.ok((select account_profile_id is null and archived_at is not null from public.child_profiles where guardian_id = '00000000-0000-0000-0000-0000000a1003'), 'الملف القديم مؤرشف ومفصول');
select t.ok((select count(*) from public.audit_logs where action = 'member_unlinked' and details ->> 'reason' like 'ربط بالخطأ%') = 1, 'فك الربط مسجَّل بسببه');
select t.ok((select count(*) from public.notifications where link = '/member') = 1, 'المستخدم يُبلَّغ');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a1003' and link = '/account' and title like 'فُكّ%') = 1, 'ولي الأمر يُبلَّغ');

-- بعد الفك يستطيع المستخدم ولي الأمر الجديد
select t.as_user('00000000-0000-0000-0000-0000000a1002');
select t.ok((select count(*) from public.child_profiles) = 0, 'لم يعد يرى ملفًا');
insert into codes select public.create_member_link_code() ->> 'code';
select t.ok((select count(*) from codes) = 2, 'يولّد كودًا جديدًا');

select t.as_service();
select '✅ member_independent_unlink' as result;
