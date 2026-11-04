-- يختبر موافقات ولي الأمر وطلبات حذف/تصدير البيانات: العزل، التحقق، منع التكرار، والمعالجة.
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000003', 'g2@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'ffffffff-0000-0000-0000-000000000004';
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002', 'ابن أول', current_date - interval '7 years'),
  ('cccccccc-0000-0000-0000-000000000002', 'ffffffff-0000-0000-0000-000000000003', 'ابن ثانٍ', current_date - interval '8 years');

-- ١) الموافقات
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.record_guardian_consents('0.1');
select public.record_guardian_consents('0.1');
select t.ok((select count(*) from public.guardian_consents) = 4, 'أربع موافقات بلا تكرار عند إعادة الاستدعاء');
select t.denied($$insert into public.guardian_consents (guardian_id, kind, version) values ('ffffffff-0000-0000-0000-000000000002', 'terms', '9')$$, 'لا إدراج مباشر للموافقات');
update public.guardian_consents set version = 'x';
select t.ok((select count(*) from public.guardian_consents where version = 'x') = 0, 'الموافقات لا تُعدَّل (لا سياسة تعديل)');
select public.record_guardian_consents('0.2');
select t.ok((select count(*) from public.guardian_consents) = 8, 'نسخة جديدة تُسجَّل كموافقات جديدة');

select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.ok((select count(*) from public.guardian_consents) = 0, 'ولي آخر لا يرى موافقات غيره');

select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.record_guardian_consents('0.1')$$, 'غير ولي الأمر لا يسجّل موافقات');
select t.ok((select count(*) from public.guardian_consents) = 8, 'الإدارة تقرأ الموافقات');

select t.as_anon();
select t.denied($$select public.record_guardian_consents('0.1')$$, 'الزائر لا يسجّل موافقات');
select t.as_service();

-- ٢) طلبات البيانات
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.request_data_action('delete_account', null, 'لم أعد أحتاج الخدمة');
select t.denied($$select public.request_data_action('delete_account', null, null)$$, 'طلب حذف حساب مفتوح مكرر مرفوض');
select public.request_data_action('delete_child', 'cccccccc-0000-0000-0000-000000000001', null);
select t.denied($$select public.request_data_action('delete_child', 'cccccccc-0000-0000-0000-000000000002', null)$$, 'لا حذف لابن ولي آخر');
select t.denied($$select public.request_data_action('delete_child', null, null)$$, 'حذف ابن بلا تحديد ابن مرفوض');
select t.denied($$select public.request_data_action('wipe_everything', null, null)$$, 'نوع غير معروف مرفوض');
select public.request_data_action('export_data', 'cccccccc-0000-0000-0000-000000000002', null);
select t.ok((select count(*) from public.data_requests where kind = 'export_data' and child_id is null) = 1, 'التصدير لا يرتبط بابن');
select t.ok((select count(*) from public.data_requests) = 3, 'ثلاثة طلبات لهذا الولي');
select t.denied($$insert into public.data_requests (requester_id, kind) values ('ffffffff-0000-0000-0000-000000000002', 'export_data')$$, 'لا إدراج مباشر للطلبات');

select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.ok((select count(*) from public.data_requests) = 0, 'ولي آخر لا يرى طلبات غيره');

select t.as_service();
select t.ok((select count(*) from public.notifications where link = '/admin/data-requests') >= 3, 'أُشعرت الإدارة بكل طلب');

-- ٣) المعالجة
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.admin_resolve_data_request((select id from public.data_requests limit 1), 'completed', null)$$, 'ولي الأمر لا يعالج الطلبات');

select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.denied($$select public.admin_resolve_data_request((select id from public.data_requests limit 1), 'completed', null)$$, 'مشرف بلا صلاحية لا يعالج');

select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.data_requests) = 3, 'المدير يرى كل الطلبات');
select public.admin_resolve_data_request((select id from public.data_requests where kind = 'export_data'), 'in_review', null);
select t.denied($$select public.admin_resolve_data_request((select id from public.data_requests where kind = 'delete_account'), 'rejected', null)$$, 'الرفض بلا سبب مرفوض');
select public.admin_resolve_data_request((select id from public.data_requests where kind = 'delete_account'), 'rejected', 'يوجد اشتراك نشط');
select public.admin_resolve_data_request((select id from public.data_requests where kind = 'export_data'), 'completed', 'أُرسلت النسخة');
select t.denied($$select public.admin_resolve_data_request((select id from public.data_requests where kind = 'export_data'), 'completed', null)$$, 'الطلب المحسوم لا يُعاد');
select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity = 'data_requests') = 3, 'القرارات مسجّلة في سجل التدقيق');
select t.ok((select count(*) from public.notifications where link = '/account/privacy') = 3, 'أُشعر الولي بكل قرار');

-- بعد الرفض يجوز تقديم طلب جديد من النوع نفسه
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.request_data_action('delete_account', null, null);
select t.ok((select count(*) from public.data_requests where kind = 'delete_account') = 2, 'طلب جديد بعد الرفض مسموح');
select t.as_service();
\echo ✅ اكتملت اختبارات الموافقات وطلبات البيانات
