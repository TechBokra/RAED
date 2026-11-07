-- يختبر القياس: الإغلاق الافتراضي، تحرير البنود واعتمادها، العتبات، توقيت النقاط، المصادر الثلاثة، شرط 70% ومصدرين،
-- الدرجات والمستويات، مراجعة الجودة، ما يراه ولي الأمر (مستويات فقط وحجب مصدر المراهق في المجالات الخاصة)، وRLS.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();
insert into auth.users (id, email, raw_user_meta_data) values
  ('55555555-5555-5555-5555-000000000001', 'boss@example.test', '{}'),
  ('55555555-5555-5555-5555-000000000002', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('55555555-5555-5555-5555-000000000003', 'i1@example.test', '{"full_name":"مدرب ١"}'),
  ('55555555-5555-5555-5555-000000000004', 'teen@students.test', '{}'),
  ('55555555-5555-5555-5555-000000000005', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('55555555-5555-5555-5555-000000000006', 'i2@example.test', '{"full_name":"مدرب ٢"}'),
  ('55555555-5555-5555-5555-000000000007', 'qsup@example.test', '{}'),
  ('55555555-5555-5555-5555-000000000008', 'plain@example.test', '{}');
update public.user_profiles set role = 'super_admin' where id = '55555555-5555-5555-5555-000000000001';
update public.user_profiles set role = 'instructor' where id in ('55555555-5555-5555-5555-000000000003', '55555555-5555-5555-5555-000000000006');
update public.user_profiles set role = 'student' where id = '55555555-5555-5555-5555-000000000004';
insert into public.admin_roles (id, name, permissions) values
  ('55555555-5555-0000-0000-0000000b0b01', 'جودة', array['canReviewQuality']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '55555555-5555-0000-0000-0000000b0b01'
  where id = '55555555-5555-5555-5555-000000000007';
update public.user_profiles set role = 'general_supervisor' where id = '55555555-5555-5555-5555-000000000008';

insert into public.child_profiles (id, guardian_id, full_name, birth_date, account_profile_id) values
  ('55555555-5555-0000-0000-0000000000a1', '55555555-5555-5555-5555-000000000002', 'مراهق', (current_date - interval '14 years 2 months')::date, '55555555-5555-5555-5555-000000000004'),
  ('55555555-5555-0000-0000-0000000000a2', '55555555-5555-5555-5555-000000000005', 'مراهق ثانٍ', (current_date - interval '14 years 2 months')::date, null);
insert into public.instructors (id, user_id, display_name, status) values
  ('55555555-5555-0000-0000-0000000000b1', '55555555-5555-5555-5555-000000000003', 'مدرب ١', 'active'),
  ('55555555-5555-0000-0000-0000000000b2', '55555555-5555-5555-5555-000000000006', 'مدرب ٢', 'active');
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('55555555-5555-0000-0000-0000000000c1', 'ms-13-15', 'برنامج 13-15', '13-15', array['psychological', 'health']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '55555555-5555-0000-0000-0000000000c1', n, (case when n <= 3 then 'psychological' else 'health' end)::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 6) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('55555555-5555-0000-0000-0000000000d1', '55555555-5555-0000-0000-0000000000c1', 'خطة 6', 6, 2, 600, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('55555555-5555-0000-0000-0000000000e1', '55555555-5555-5555-5555-000000000002', '55555555-5555-0000-0000-0000000000a1', '55555555-5555-0000-0000-0000000000d1', 'pending_payment', '55555555-5555-0000-0000-0000000000b1'),
  ('55555555-5555-0000-0000-0000000000e2', '55555555-5555-5555-5555-000000000005', '55555555-5555-0000-0000-0000000000a2', '55555555-5555-0000-0000-0000000000d1', 'pending_payment', '55555555-5555-0000-0000-0000000000b1');
update public.enrollments set status = 'active' where id in ('55555555-5555-0000-0000-0000000000e1', '55555555-5555-0000-0000-0000000000e2');
select t.ok((select count(*) from public.sessions where enrollment_id = '55555555-5555-0000-0000-0000000000e1') = 6, 'جلسات الاشتراك تولّدت');

-- ١) مغلق افتراضيًا
select t.as_service();
select t.ok(public.measurement_enabled() is false, 'القياس مغلق افتراضيًا');
select t.as_user('55555555-5555-5555-5555-000000000008');
select t.denied($$select public.admin_set_measurement_enabled(true)$$, 'بلا صلاحية الإعدادات لا يفتح');
select t.denied($$select public.admin_add_measurement_items('psychological', '13-15', 'child', 'A', '[{"body":"بند اختبار"}]'::jsonb)$$, 'بلا صلاحية المحتوى لا يضيف بنودًا');
select t.denied($$select public.admin_set_measurement_threshold('psychological', '13-15', 30, 60)$$, 'بلا صلاحية المحتوى لا يضبط العتبات');

-- ٢) تحرير البنود (المدير = super_admin)
select t.as_user('55555555-5555-5555-5555-000000000001');
select t.denied($$select public.admin_add_measurement_items('psychological', '6-9', 'child', 'A', '[{"body":"بند اختبار"}]'::jsonb)$$, 'لا بنود للطفل في 6–9');
select t.denied($$select public.admin_add_measurement_items('psychological', '13-15', 'other', 'A', '[{"body":"بند اختبار"}]'::jsonb)$$, 'مصدر غير صالح');
select t.denied($$select public.admin_add_measurement_items('psychological', '13-15', 'child', 'C', '[{"body":"بند اختبار"}]'::jsonb)$$, 'نسخة غير صالحة');
select t.denied($$select public.admin_add_measurement_items('psychological', '13-15', 'child', 'A', '[{"body":"ب"}]'::jsonb)$$, 'نص قصير مرفوض');
select t.denied($$select public.admin_add_measurement_items('psychological', '13-15', 'child', 'A', '[]'::jsonb)$$, 'قائمة فارغة مرفوضة');

-- مجموعة ببندين لا تُعتمد
select public.admin_add_measurement_items('social', '13-15', 'child', 'A', '[{"body":"بند أول"},{"body":"بند ثانٍ"}]'::jsonb);
select t.denied($$select public.admin_approve_measurement_items('social', '13-15', 'child', 'A')$$, 'أقل من 3 بنود لا يُعتمد');
select t.ok(public.admin_add_measurement_items('social', '13-15', 'child', 'A', '[{"body":"بند ثالث"}]'::jsonb) = 1, 'إضافة بند لاحق');
select id as draft_item from public.measurement_items where domain = 'social' and body = 'بند ثالث' \gset
select public.admin_update_measurement_item(:'draft_item'::uuid, 'بند ثالث معدّل', true);
select t.ok((select body from public.measurement_items where id = :'draft_item'::uuid) = 'بند ثالث معدّل', 'تعديل المسودة');
select t.ok((select position from public.measurement_items where id = :'draft_item'::uuid) = 3, 'الموضع تسلسلي');
select public.admin_delete_measurement_item(:'draft_item'::uuid);
select t.ok((select count(*) from public.measurement_items where domain = 'social') = 2, 'حذف المسودة');

-- بنود حقيقية: نفسي وصحي × (طفل، مدرب، ولي أمر) × نسخة A، ثلاثة بنود لكل مجموعة
select public.admin_add_measurement_items(d.dom::public.content_domain, '13-15', s.src, 'A',
         '[{"body":"بند أول"},{"body":"بند ثانٍ"},{"body":"بند ثالث"}]'::jsonb)
  from (values ('psychological'), ('health')) d(dom), (values ('child'), ('trainer'), ('guardian')) s(src)
 where not (d.dom = 'health' and s.src = 'guardian');
-- ولي الأمر صحي: الثالث عكسي
select public.admin_add_measurement_items('health', '13-15', 'guardian', 'A',
       '[{"body":"بند أول"},{"body":"بند ثانٍ"},{"body":"بند ثالث عكسي","reverse":true}]'::jsonb);
-- مسودات الاجتماعي المتبقية (بندان) تُزال بالخادم لتبقى المجموعات المعتمدة كما هي
select t.as_service();
delete from public.measurement_items where domain = 'social';
select t.as_user('55555555-5555-5555-5555-000000000001');
select public.admin_approve_measurement_items(d.dom::public.content_domain, '13-15', s.src, 'A')
  from (values ('psychological'), ('health')) d(dom), (values ('child'), ('trainer'), ('guardian')) s(src);
select t.ok((select count(*) from public.measurement_items where status = 'approved') = 18, 'اعتُمدت 18 بندًا');
select id as appr_item from public.measurement_items where status = 'approved' limit 1 \gset
select t.denied(format($$select public.admin_update_measurement_item(%L::uuid, 'تعديل بعد الاعتماد', false)$$, :'appr_item'), 'البند المعتمد لا يُعدَّل');
select t.denied(format($$select public.admin_delete_measurement_item(%L::uuid)$$, :'appr_item'), 'البند المعتمد لا يُحذف');

-- ٣) العتبات
select t.denied($$select public.admin_set_measurement_threshold('psychological', '13-15', 60, 40)$$, 'الأدنى أقل من الأعلى');
select t.denied($$select public.admin_set_measurement_threshold('psychological', '13-15', 0, 40)$$, 'الصفر مرفوض');
select t.denied($$select public.admin_set_measurement_threshold('psychological', '13-15', 40, 101)$$, 'أكثر من 100 مرفوض');
select public.admin_set_measurement_threshold('psychological', '13-15', 55, 80);
select public.admin_set_measurement_threshold('health', '13-15', 40, 70);
select t.ok((select count(*) from public.audit_logs where entity = 'measurement_thresholds') = 2, 'العتبات تُسجَّل في السجل');

-- ٤) المقياس مغلق: لا يُفتح حتى يفتحه المالك
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian')) = 0, 'مغلق: لا بنود تُعرض');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian', '[]'::jsonb)$$, 'مغلق: لا إرسال');
select t.ok(public.measurement_status('55555555-5555-0000-0000-0000000000e1'::uuid) = '[]'::jsonb, 'مغلق: لا حالة');

select t.as_user('55555555-5555-5555-5555-000000000001');
select public.admin_set_measurement_enabled(true);
select t.ok(public.measurement_enabled(), 'فُتح');

-- ٥) المصادر: كل مصدر لنفسه فقط
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian')) = 6, 'ولي الأمر يرى 6 بنود');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer')) = 0, 'ولي الأمر لا يطلب نموذج المدرب');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'child')) = 0, 'ولي الأمر لا يطلب نموذج الطفل');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'mid', 'guardian')) = 0, 'المنتصف مغلق الآن');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer', '[]'::jsonb)$$, 'ولي الأمر لا يرسل باسم المدرب');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'mid', 'guardian', '[]'::jsonb)$$, 'المنتصف غير مفتوح');
select t.as_user('55555555-5555-5555-5555-000000000005');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian')) = 0, 'ولي أمر آخر لا يرى بنود اشتراك غيره');
select t.as_user('55555555-5555-5555-5555-000000000006');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer')) = 0, 'مدرب آخر لا يرى');

-- المدرب: كله 4 (نفسي 100، صحي 100)
select t.as_user('55555555-5555-5555-5555-000000000003');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer')) = 6, 'المدرب يرى 6 بنود');
select t.ok(public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value', 4)) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer'))) = 6, 'حُفظت إجابات المدرب');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer',
  jsonb_build_array(jsonb_build_object('item', (select id from public.measurement_items where source = 'child' limit 1), 'value', 3)))$$, 'بند مصدر آخر مرفوض');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer',
  jsonb_build_array(jsonb_build_object('item', (select id from public.measurement_items where source = 'trainer' limit 1), 'value', 5)))$$, 'القيمة 5 مرفوضة');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'trainer',
  jsonb_build_array(jsonb_build_object('item', (select id from public.measurement_items where source = 'trainer' limit 1), 'value', 2.5)))$$, 'القيمة العشرية مرفوضة');

-- الطفل (المراهق بحسابه): كله 4
select t.as_user('55555555-5555-5555-5555-000000000004');
select t.ok(public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'child',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value', 4)) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'child'))) = 6, 'حُفظت إجابات الطفل');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian')) = 0, 'الطفل لا يرى نموذج ولي الأمر');

-- ولي الأمر: النفسي كله 1 (0)، الصحي 4 و4 والعكسي 1 (100)
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok(public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value',
     case when domain = 'psychological' then 1 when item_position = 3 then 1 else 4 end))
     from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian'))) = 6, 'حُفظت إجابات ولي الأمر');
-- إعادة الإرسال تحدّث ولا تكرّر
select t.ok(public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value',
     case when domain = 'psychological' then 1 when item_position = 3 then 1 else 4 end))
     from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian'))) = 6, 'إعادة الإرسال');
select t.as_service();
select t.ok((select count(*) from public.measurement_responses where enrollment_id = '55555555-5555-0000-0000-0000000000e1') = 18, '18 إجابة بلا تكرار');

-- ٦) الدرجات: للإدارة كاملة، ولولي الأمر بحجب مصدر الطفل في النفسي (مجال خاص فوق 13)
select t.ok((select score from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', false) where domain = 'psychological') = 66.7, 'النفسي للإدارة 66.7');
select t.ok((select level from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', false) where domain = 'psychological') = 'progressing', 'النفسي للإدارة: قيد التقدّم');
select t.ok((select score from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', false) where domain = 'health') = 100, 'الصحي 100 (والعكسي يُقلب)');
select t.ok((select score from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', true) where domain = 'psychological') = 50, 'النفسي لولي الأمر 50 بلا مصدر الطفل');
select t.ok((select level from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', true) where domain = 'psychological') = 'starting', 'النفسي لولي الأمر: بداية');
select t.ok((select level from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', true) where domain = 'health') = 'mastered', 'الصحي لولي الأمر: متقن');

-- ٧) قبل المراجعة: ولي الأمر لا يرى شيئًا
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid) = '[]'::jsonb, 'قبل المراجعة: لا نتيجة');

-- مراجعة الجودة
select t.as_user('55555555-5555-5555-5555-000000000008');
select t.denied($$select public.admin_measurement_review_queue()$$, 'بلا صلاحية الجودة لا يرى الطابور');
select t.denied($$select public.admin_review_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline')$$, 'بلا صلاحية الجودة لا يراجع');
select t.as_user('55555555-5555-5555-5555-000000000007');
select t.ok(jsonb_path_exists(public.admin_measurement_review_queue(),
  '$[*] ? (@.enrollmentId == $e).domains[*] ? (@.domain == "psychological" && @.score == 66.7)',
  '{"e": "55555555-5555-0000-0000-0000000000e1"}'::jsonb), 'الطابور يعرض الدرجات للإدارة');
select t.denied($$select public.admin_review_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'bogus')$$, 'نقطة غير صالحة');
select public.admin_review_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline');
select t.ok(not jsonb_path_exists(public.admin_measurement_review_queue(), '$[*] ? (@.enrollmentId == $e)', '{"e": "55555555-5555-0000-0000-0000000000e1"}'::jsonb), 'خرجت من الطابور بعد المراجعة');

-- ٨) بعد المراجعة: ولي الأمر يرى المستويات فقط
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid)
  = '[{"point":"baseline","domains":[{"domain":"psychological","level":"starting"},{"domain":"health","level":"mastered"}]}]'::jsonb,
  'ولي الأمر يرى المستوى فقط');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid)::text not like '%score%', 'لا درجات في عرض ولي الأمر');
select t.as_user('55555555-5555-5555-5555-000000000005');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid) = '[]'::jsonb, 'ولي أمر آخر لا يرى');

-- ٩) شرط المصدرين و70%
select t.as_user('55555555-5555-5555-5555-000000000003');
select public.submit_measurement('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline', 'trainer',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value', 4)) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline', 'trainer')));
select t.as_user('55555555-5555-5555-5555-000000000005');
-- إجابة بند واحد من ثلاثة (33%) لا تكفي
select public.submit_measurement('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline', 'guardian',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value', 4)) from (select * from public.measurement_form_items('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline', 'guardian') where domain = 'psychological' limit 1) x));
select t.as_service();
select t.ok((select count(*) from public.measurement_scores('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline', false)) = 0, 'مصدر بإجابات ناقصة لا يُحتسب فلا نتيجة');
select t.as_user('55555555-5555-5555-5555-000000000007');
select t.denied($$select public.admin_review_measurement('55555555-5555-0000-0000-0000000000e2'::uuid, 'baseline')$$, 'لا مراجعة بلا نتيجة مكتملة');
select t.ok(not jsonb_path_exists(public.admin_measurement_review_queue(), '$[*] ? (@.enrollmentId == $e)', '{"e": "55555555-5555-0000-0000-0000000000e2"}'::jsonb), 'غير المكتمل لا يدخل الطابور');

-- ١٠) بلا عتبات: لا مستوى
select t.as_service();
delete from public.measurement_thresholds where domain = 'psychological';
select t.ok((select level from public.measurement_scores('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', true) where domain = 'psychological') is null, 'بلا عتبات لا مستوى');
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid)
  = '[{"point":"baseline","domains":[{"domain":"health","level":"mastered"}]}]'::jsonb, 'ولي الأمر لا يرى محورًا بلا عتبات');

-- ١١) توقيت المنتصف: بعد 3 جلسات مكتملة (نصف الخطة) يُغلق القبلي ويُفتح المنتصف
select t.as_service();
update public.sessions set status = 'completed', scheduled_at = now() - interval '3 days'
 where enrollment_id = '55555555-5555-0000-0000-0000000000e1' and position <= 3;
select t.as_user('55555555-5555-5555-5555-000000000001');
select public.admin_add_measurement_items('psychological', '13-15', 'guardian', 'B',
  '[{"body":"بند منتصف أول"},{"body":"بند منتصف ثانٍ"},{"body":"بند منتصف ثالث"}]'::jsonb);
select public.admin_approve_measurement_items('psychological', '13-15', 'guardian', 'B');
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'baseline', 'guardian', '[]'::jsonb)$$, 'القبلي أُغلق بعد جلستين');
select t.ok((select count(*) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'mid', 'guardian')) = 3, 'المنتصف مفتوح بنسخة B');
select t.ok(public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'mid', 'guardian',
  (select jsonb_agg(jsonb_build_object('item', item_id, 'value', 3)) from public.measurement_form_items('55555555-5555-0000-0000-0000000000e1'::uuid, 'mid', 'guardian'))) = 3, 'حُفظ المنتصف');
select t.ok(public.measurement_status('55555555-5555-0000-0000-0000000000e1'::uuid)
  @> '[{"point":"mid","open":true,"total":3,"answered":3},{"point":"baseline","open":false},{"point":"end","open":false}]'::jsonb, 'حالة النقاط');
select t.denied($$select public.submit_measurement('55555555-5555-0000-0000-0000000000e1'::uuid, 'end', 'guardian', '[]'::jsonb)$$, 'البعدي غير مفتوح قبل اكتمال الخطة');

-- ١٢) RLS على الجداول
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok((select count(*) from public.measurement_items) = 0, 'ولي الأمر لا يقرأ البنود مباشرة');
select t.ok((select count(*) from public.measurement_thresholds) = 0, 'ولي الأمر لا يقرأ العتبات');
select t.ok((select count(*) from public.measurement_responses where respondent_id <> auth.uid()) = 0, 'ولي الأمر لا يرى إجابات غيره');
select t.ok((select count(*) from public.measurement_responses where respondent_id = auth.uid()) > 0, 'يرى إجاباته');
select t.denied(format($$insert into public.measurement_responses (enrollment_id, point, item_id, value, respondent_id)
  values ('55555555-5555-0000-0000-0000000000e1', 'mid', %L::uuid, 4, auth.uid())$$, :'appr_item'), 'لا كتابة مباشرة');
select t.as_user('55555555-5555-5555-5555-000000000007');
select t.ok((select count(*) from public.measurement_responses) >= 18, 'مشرف الجودة يقرأ الإجابات');
select t.ok((select count(*) from public.measurement_items) > 0, 'مشرف الجودة يقرأ البنود');

-- ١٣) الإغلاق يخفي ما سبق
select t.as_user('55555555-5555-5555-5555-000000000001');
select public.admin_set_measurement_enabled(false);
select t.as_user('55555555-5555-5555-5555-000000000002');
select t.ok(public.guardian_measurement_report('55555555-5555-0000-0000-0000000000e1'::uuid) = '[]'::jsonb, 'الإغلاق يخفي نتائج ولي الأمر');
select t.ok(public.measurement_status('55555555-5555-0000-0000-0000000000e1'::uuid) = '[]'::jsonb, 'الإغلاق يخفي الحالة');
select t.as_service();
