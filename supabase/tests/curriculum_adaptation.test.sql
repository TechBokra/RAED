-- يختبر: ملاحظة التكييف في التقرير، طلب الاستبدال/التبديل، السقف، موافقة مشرف الجودة، التطبيق على الجلسة، إشعار الأسرة، الخصوصية.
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
  ('00000000-0000-0000-0000-0000000a0007', 'plain@example.test', '{}');
update public.user_profiles set role = 'instructor' where id in ('00000000-0000-0000-0000-0000000a0003', '00000000-0000-0000-0000-0000000a0004');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000a0005';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-0000000b0b01', 'جودة', array['canReviewQuality']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-0000000b0b01'
  where id = '00000000-0000-0000-0000-0000000a0006';
update public.user_profiles set role = 'general_supervisor' where id = '00000000-0000-0000-0000-0000000a0007';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000a0001', 'طفل ١', (current_date - interval '7 years 3 months')::date),
  ('00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000a0002', 'طفل ٢', (current_date - interval '7 years 3 months')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b0001', '00000000-0000-0000-0000-0000000a0003', 'مدرب ١', 'active'),
  ('00000000-0000-0000-0000-0000000b0002', '00000000-0000-0000-0000-0000000a0004', 'مدرب ٢', 'active');
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000d0001', 'test-6-9', 'برنامج اختبار', '6-9', array['psychological', 'social']::public.content_domain[], true);
-- ١..٦ نفسي، ٧..١٢ اجتماعي
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000d0001', n, (case when n <= 6 then 'psychological' else 'social' end)::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now() from generate_series(1, 12) n;
-- خطتان: 6 جلسات (سقف 1) و12 (سقف 3)
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active) values
  ('00000000-0000-0000-0000-0000000f0006', '00000000-0000-0000-0000-0000000d0001', 'خطة 6', 6, 2, 600, true),
  ('00000000-0000-0000-0000-0000000f0012', '00000000-0000-0000-0000-0000000d0001', 'خطة 12', 12, 3, 1000, true);
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id) values
  ('00000000-0000-0000-0000-0000000e0006', '00000000-0000-0000-0000-0000000a0001', '00000000-0000-0000-0000-0000000c0001', '00000000-0000-0000-0000-0000000f0006', 'pending_payment', '00000000-0000-0000-0000-0000000b0001'),
  ('00000000-0000-0000-0000-0000000e0012', '00000000-0000-0000-0000-0000000a0002', '00000000-0000-0000-0000-0000000c0002', '00000000-0000-0000-0000-0000000f0012', 'pending_payment', '00000000-0000-0000-0000-0000000b0001');
update public.enrollments set status = 'active';

select date_trunc('minute', now()) as base \gset
-- اشتراك الـ6: جلسات 1..6 مجدولة بعد 3..8 أيام. اشتراك الـ12: جلسات 1..12 بعد 3..14 يومًا.
update public.sessions set status = 'scheduled', scheduled_at = :'base'::timestamptz + (position + 2) * interval '1 day'
 where enrollment_id in ('00000000-0000-0000-0000-0000000e0006', '00000000-0000-0000-0000-0000000e0012');

select id as a1 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0006' and position = 1 \gset
select id as a2 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0006' and position = 2 \gset
select id as b1 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0012' and position = 1 \gset
select id as b2 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0012' and position = 2 \gset
select id as b3 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0012' and position = 3 \gset
select id as b4 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0012' and position = 4 \gset
select id as b5 from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0012' and position = 5 \gset
select id as ps2 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 2 \gset
select id as ps3 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 3 \gset
select id as ps4 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 4 \gset
select id as ps5 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 5 \gset
select id as ps6 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 6 \gset
select id as ps7 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 7 \gset
select id as ps8 from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000d0001' and position = 8 \gset

-- ١) الإعداد: الافتراضي 30، ويُضبط بصلاحية الإعدادات فقط
select t.as_service();
select t.ok(public.curriculum_adaptation_max_percent() = 30, 'النسبة الافتراضية 30');
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied($$select public.admin_set_curriculum_setting('curriculum.adaptation', '{"maxPercent": 20}'::jsonb)$$, 'مشرف بلا صلاحية الإعدادات لا يضبط');
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select t.denied($$select public.admin_set_curriculum_setting('curriculum.adaptation', '{"maxPercent": 80}'::jsonb)$$, 'أكثر من 50 مرفوض');
select t.denied($$select public.admin_set_curriculum_setting('curriculum.adaptation', '{"maxPercent": 12.5}'::jsonb)$$, 'غير صحيح مرفوض');
select t.denied($$select public.admin_set_curriculum_setting('other.key', '{"maxPercent": 20}'::jsonb)$$, 'مفتاح غير مسموح');

-- ٢) ملاحظة التكييف في التقرير
update public.sessions set scheduled_at = now() - interval '2 hours' where id = :'b1'::uuid;
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.submit_session_report(:'b1'::uuid, 'present', 'met', 4::smallint, 'ملخص', 'توصية', 'استبدلتُ المثال بقصة من حياة الطفل') as rid \gset
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.ok((select adaptation_note from public.session_reports where session_id = :'b1'::uuid) = 'استبدلتُ المثال بقصة من حياة الطفل', 'ولي الأمر يرى ملاحظة التكييف');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.submit_session_report(%L::uuid, 'present', 'met', 4::smallint, 'م', 'ت', %L)$$, :'b1', repeat('ا', 1001)), 'ملاحظة أطول من 1000 مرفوضة');
select t.as_service();

-- ٣) رفض ما لا يجوز في الطلب
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', :'ps8'), 'مدرب آخر لا يطلب على جلسة غيره');
select t.as_user('00000000-0000-0000-0000-0000000a0002');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', :'ps8'), 'ولي الأمر ليس مدربًا');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'س')$$, :'b2', :'ps3'), 'السبب إلزامي');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b1', :'ps3'), 'جلسة سبق إنجازها لا تُكيَّف');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', :'ps8'), 'محور مختلف مرفوض');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', :'ps2'), 'الجلسة نفسها مرفوضة');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', gen_random_uuid()), 'بديل غير موجود');

-- ٤) تبديل موضعين (خطة 12 كلها مستخدمة): ج2 ↔ ج4 (نفسي). سقف 12 = 3 والتبديل يستهلك 2
select public.request_session_swap(:'b2'::uuid, :'ps4'::uuid, 'الطفل يحتاج تنظيم الانفعال قبل التحدي') as req1 \gset
select t.as_service();
select t.ok((select kind from public.session_swap_requests where id = :'req1'::uuid) = 'reorder', 'جلسة تحملها جلسة أخرى ⇒ تبديل');
select t.ok((select partner_session_id from public.session_swap_requests where id = :'req1'::uuid) = :'b4'::uuid, 'الشريك ج4');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0006' and title = 'طلب تكييف جلسة') = 1, 'مشرف الجودة أُشعر');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0007' and title = 'طلب تكييف جلسة') = 0, 'من لا يملك الجودة لا يُشعر');
-- لا يتغير شيء قبل الموافقة
select t.ok((select program_session_id from public.sessions where id = :'b2'::uuid) = :'ps2'::uuid, 'قبل الموافقة: لا تغيير');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b2', :'ps5'), 'طلب معلّق واحد لكل جلسة');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b3', :'ps4'), 'جلسة الشريك عليها طلب معلّق');

-- ٥) القرار: صلاحية الجودة فقط
select t.as_user('00000000-0000-0000-0000-0000000a0007');
select t.denied(format($$select public.decide_session_swap(%L::uuid, true, null)$$, :'req1'), 'مشرف بلا صلاحية الجودة لا يقرر');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.decide_session_swap(%L::uuid, true, null)$$, :'req1'), 'المدرب لا يوافق على طلبه');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.denied(format($$select public.decide_session_swap(%L::uuid, false, null)$$, :'req1'), 'الرفض يحتاج سببًا');
select public.decide_session_swap(:'req1'::uuid, true, 'مناسب');
select t.as_service();
select t.ok((select status from public.session_swap_requests where id = :'req1'::uuid) = 'approved', 'اعتُمد');
select t.ok((select program_session_id from public.sessions where id = :'b2'::uuid) = :'ps4'::uuid, 'ج2 صارت تحمل محتوى 4');
select t.ok((select program_session_id from public.sessions where id = :'b4'::uuid) = :'ps2'::uuid, 'ج4 صارت تحمل محتوى 2');
select t.ok((select position from public.sessions where id = :'b2'::uuid) = 2, 'الموضع ثابت');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0002' and title = 'كُيِّفت جلسة قادمة لطفلك') = 1, 'ولي الأمر أُشعر');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0003' and title = 'اعتُمد تكييف الجلسة') = 1, 'المدرب أُشعر');
select t.ok((select count(*) from public.audit_logs where entity = 'session_swap_request' and action = 'approve') = 1, 'تدقيق القرار');

-- ٦) السقف: خطة 12 ⇒ 3. استُهلك 2؛ طلب تبديل آخر (يستهلك 2) يتجاوز، واستبدال/تبديل لا يضيف إلا واحدًا غير ممكن هنا
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'b3', :'ps5'), 'تجاوز السقف (4 من 3) مرفوض');
-- تبديل يعيد الموضعين لأصلهما يخفض العدد فيجوز: ج2 ← محتوى 2 (تحمله ج4 الآن)
select public.request_session_swap(:'b2'::uuid, :'ps2'::uuid, 'إرجاع الترتيب الأصلي') as req2 \gset
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.decide_session_swap(:'req2'::uuid, true, null);
select t.as_service();
select t.ok((select program_session_id from public.sessions where id = :'b2'::uuid) = :'ps2'::uuid, 'عاد الترتيب الأصلي');
select t.ok(public.swap_projected_changes('00000000-0000-0000-0000-0000000e0012'::uuid, null, null, null, null) = 0, 'لا جلسات مُكيَّفة بعد الإرجاع');

-- ٧) سقف خطة 6 = floor(6×0.3) = 1. نُنقل محتوى ج6 إلى 7 (اجتماعي) فيُستهلك السقف، ثم أي تكييف إضافي مرفوض
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'a2', :'ps7'), 'استبدال بمحور مختلف مرفوض');
select t.as_service();
update public.sessions set program_session_id = :'ps7'::uuid where enrollment_id = '00000000-0000-0000-0000-0000000e0006' and position = 6;
select t.ok(public.swap_projected_changes('00000000-0000-0000-0000-0000000e0006'::uuid, null::uuid, null::uuid, null::uuid, null::uuid) = 1, 'جلسة مُكيَّفة واحدة في خطة 6');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied(format($$select public.request_session_swap(%L::uuid, %L::uuid, 'سبب تربوي')$$, :'a2', :'ps6'), 'سقف خطة 6 مستهلك (2 من 1)');

select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select used from public.session_adaptation_usage(:'a2'::uuid)) = 1 and (select cap from public.session_adaptation_usage(:'a2'::uuid)) = 1, 'الاستهلاك 1 من 1 للمدرب صاحب الجلسة');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.session_adaptation_usage(:'a2'::uuid)) = 0, 'مدرب آخر لا يرى الاستهلاك');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select cap from public.session_adaptation_usage(:'a2'::uuid)) = 1, 'مشرف الجودة يرى الاستهلاك');

-- ٨) رفع السقف من الإعدادات ثم استبدال حقيقي (محتوى 6 صار غير مستخدم في اشتراك الـ6)
select t.as_user('00000000-0000-0000-0000-0000000a0005');
select public.admin_set_curriculum_setting('curriculum.adaptation', '{"maxPercent": 50}'::jsonb);
select t.as_service();
select t.ok(public.curriculum_adaptation_max_percent() = 50, 'النسبة صارت 50');
select t.ok((select count(*) from public.audit_logs where entity = 'site_settings' and entity_id = 'curriculum.adaptation') = 1, 'تدقيق الإعداد');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.request_session_swap(:'a2'::uuid, :'ps6'::uuid, 'يناسب مرحلة الطفل أكثر') as req3 \gset
select t.as_service();
select t.ok((select kind from public.session_swap_requests where id = :'req3'::uuid) = 'replace', 'هدف غير مستخدم ⇒ استبدال');

-- ٩) الرفض لا يغيّر شيئًا ويُعلم المدرب بالسبب
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select public.decide_session_swap(:'req3'::uuid, false, 'الجلسة الأصلية أنسب');
select t.as_service();
select t.ok((select program_session_id from public.sessions where id = :'a2'::uuid) = :'ps2'::uuid, 'الرفض لا يغيّر الجلسة');
select t.ok((select status from public.session_swap_requests where id = :'req3'::uuid) = 'rejected', 'حالة مرفوض');
select t.ok((select message from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0003' and title = 'رُفض تكييف الجلسة') like '%الجلسة الأصلية أنسب%', 'المدرب يعرف سبب الرفض');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.denied(format($$select public.decide_session_swap(%L::uuid, true, null)$$, :'req3'), 'لا يُقرَّر طلب مغلق مرتين');

-- ١٠) استبدال يُعتمد فعلًا، ثم سحب طلب معلّق
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.request_session_swap(:'a2'::uuid, :'ps6'::uuid, 'محاولة ثانية') as req4 \gset
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select public.decide_session_swap(:'req4'::uuid, true, null);
select t.as_service();
select t.ok((select program_session_id from public.sessions where id = :'a2'::uuid) = :'ps6'::uuid, 'الاستبدال طُبّق');
select t.ok((select count(*) from public.sessions where enrollment_id = '00000000-0000-0000-0000-0000000e0006') = 6, 'عدد جلسات الطفل كما هو');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.request_session_swap(:'b5'::uuid, :'ps3'::uuid, 'ترتيب أنسب للطفل') as req5 \gset
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.denied(format($$select public.cancel_session_swap(%L::uuid)$$, :'req5'), 'مدرب آخر لا يسحب');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select public.cancel_session_swap(:'req5'::uuid);
select t.as_service();
select t.ok((select status from public.session_swap_requests where id = :'req5'::uuid) = 'cancelled', 'سُحب الطلب');

-- ١١) عرض الأسرة: العنوان الفعلي وسبب التكييف (ولي الأمر ١ للاشتراك الأول فقط)
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select title from public.guardian_session_view(array[:'a2'::uuid])) = 'جلسة 6', 'العنوان الفعلي بعد الاستبدال');
select t.ok((select adapted from public.guardian_session_view(array[:'a2'::uuid])) is true, 'علامة «كُيِّفت»');
select t.ok((select adaptation_reason from public.guardian_session_view(array[:'a2'::uuid])) = 'محاولة ثانية', 'سبب التكييف يظهر لولي الأمر');
select t.ok((select count(*) from public.guardian_session_view(array[:'b2'::uuid])) = 0, 'لا يرى جلسات أسرة أخرى');
select t.ok((select adapted from public.guardian_session_view(array[:'a1'::uuid])) is false, 'جلسة غير مُكيَّفة');
select t.as_anon();
select t.denied(format($$select * from public.guardian_session_view(array[%L::uuid])$$, :'a2'), 'الزائر لا يستدعي');

-- ١٢) الخصوصية: لا يقرأ الجداول إلا صاحبها والإدارة
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.session_swap_requests) = 0, 'ولي الأمر لا يقرأ الطلبات مباشرة');
select t.as_user('00000000-0000-0000-0000-0000000a0004');
select t.ok((select count(*) from public.session_swap_requests) = 0, 'مدرب آخر لا يقرأ');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.ok((select count(*) from public.session_swap_requests) = 5, 'المدرب يقرأ طلباته');
select t.as_user('00000000-0000-0000-0000-0000000a0006');
select t.ok((select count(*) from public.session_swap_requests) = 5, 'مشرف الجودة يقرأ الكل');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
update public.session_swap_requests set status = 'approved' where status = 'cancelled';
select t.as_service();
select t.ok((select count(*) from public.session_swap_requests where status = 'cancelled') = 1, 'لا كتابة مباشرة (لا سياسة تحديث)');
