-- اختبارات: ملفات المدربين (إرسال → مراجعة → ظهور عام آمن، وحراسة الحقول المعتمدة).
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000f001', 'boss@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000f002', 'ta@example.test', '{"full_name":"المدرب أ","phone":"01000000000"}'),
  ('00000000-0000-0000-0000-00000000f003', 'tb@example.test', '{}'),
  ('00000000-0000-0000-0000-00000000f004', 'guardian@example.test', '{}');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-00000000f001';
update public.user_profiles set role = 'instructor' where id in
  ('00000000-0000-0000-0000-00000000f002', '00000000-0000-0000-0000-00000000f003');
insert into public.instructors (id, user_id, display_name, status, pipeline_exempt, weekly_schedule) values
  ('00000000-0000-0000-0000-00000000a001', '00000000-0000-0000-0000-00000000f002', 'نهى', 'active', true, '[{"day":6,"from":"16:00","to":"19:00"}]'),
  ('00000000-0000-0000-0000-00000000a002', '00000000-0000-0000-0000-00000000f003', 'تامر', 'active', true, '[]');

-- قبل أي اعتماد: الزائر لا يرى أحدًا
select t.as_anon();
select t.ok((select count(*) from public.public_trainers()) = 0, 'لا ظهور قبل اعتماد الملف');

-- المدرب لا يعدّل الملف المعتمد مباشرة
select t.as_user('00000000-0000-0000-0000-00000000f002');
select t.denied($$update public.instructors set bio = 'نبذة مباشرة' where id = '00000000-0000-0000-0000-00000000a001'$$, 'لا تعديل مباشر للنبذة');
select t.denied($$update public.instructors set profile_approved_at = now() where id = '00000000-0000-0000-0000-00000000a001'$$, 'لا يعتمد نفسه');
select t.denied($$update public.instructors set display_name = 'اسم آخر' where id = '00000000-0000-0000-0000-00000000a001'$$, 'لا يغيّر الاسم المعروض');
update public.instructors set weekly_schedule = '[{"day":1,"from":"16:00","to":"19:00"}]' where id = '00000000-0000-0000-0000-00000000a001';
select t.ok((select weekly_schedule -> 0 ->> 'day' from public.instructors where id = '00000000-0000-0000-0000-00000000a001') = '1', 'جدوله ما زال قابلًا للتعديل');

-- تحقق الإرسال
select t.denied($$select public.submit_profile_request('قصيرة', array['تربية'], 3, null)$$, 'نبذة قصيرة');
select t.denied($$select public.submit_profile_request(repeat('ن', 60), array[]::text[], 3, 'https://res.cloudinary.com/demo/image/upload/a.jpg')$$, 'بلا تخصص');
select t.denied($$select public.submit_profile_request(repeat('ن', 60), array['تربية'], 3, 'https://evil.example/a.jpg')$$, 'صورة من مصدر غير Cloudinary');
select t.denied($$select public.submit_profile_request(repeat('ن', 60), array['تربية'], 99, 'https://res.cloudinary.com/demo/image/upload/a.jpg')$$, 'خبرة خارج النطاق');

select public.submit_profile_request(repeat('ن', 60), array['تربية', ' تربية ', 'إرشاد أسري', ''], 6, 'https://res.cloudinary.com/demo/image/upload/a.jpg');
select t.as_service();
select t.ok((select count(*) from public.instructor_profile_requests where status = 'pending') = 1, 'طلب معلّق واحد');
select t.ok((select cardinality(specialties) from public.instructor_profile_requests) = 2, 'التخصصات تُنظّف من المكرر والفارغ');
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-00000000f001') = 1, 'إشعار للإدارة');

-- إعادة الإرسال تحدّث المعلّق لا تكرّره
select t.as_user('00000000-0000-0000-0000-00000000f002');
select public.submit_profile_request(repeat('م', 70), array['تربية'], 7, 'https://res.cloudinary.com/demo/image/upload/b.jpg');
select t.ok((select count(*) from public.instructor_profile_requests) = 1, 'التحديث لا ينشئ طلبًا ثانيًا');
select t.ok((select years_experience from public.instructor_profile_requests) = 7, 'القيم المحدّثة محفوظة');
select t.ok((select count(*) from public.instructor_profile_requests) = 1, 'المدرب يرى طلبه');
select t.as_user('00000000-0000-0000-0000-00000000f003');
select t.ok((select count(*) from public.instructor_profile_requests) = 0, 'مدرب آخر لا يرى طلب غيره');
select t.as_user('00000000-0000-0000-0000-00000000f004');
select t.denied($$select public.submit_profile_request(repeat('ن', 60), array['تربية'], 3, 'https://res.cloudinary.com/demo/image/upload/a.jpg')$$, 'غير المدرب لا يرسل');

-- المراجعة: صلاحية وسبب رفض
select t.denied($$select public.review_profile_request((select id from public.instructor_profile_requests limit 1), true, null)$$, 'غير الإداري لا يراجع');
select t.as_user('00000000-0000-0000-0000-00000000f003');
select t.denied($$select public.review_profile_request(gen_random_uuid(), true, null)$$, 'مدرب لا يراجع');
select t.as_user('00000000-0000-0000-0000-00000000f001');
select t.denied($$select public.review_profile_request((select id from public.instructor_profile_requests limit 1), false, null)$$, 'الرفض بلا سبب مرفوض');
select public.review_profile_request((select id from public.instructor_profile_requests limit 1), false, 'أضف خبرتك العملية بتفصيل أكثر');
select t.ok((select status from public.instructor_profile_requests limit 1) = 'rejected', 'رُفض الطلب');
select t.ok((select profile_approved_at from public.instructors where id = '00000000-0000-0000-0000-00000000a001') is null, 'الرفض لا يعتمد شيئًا');
select t.as_anon();
select t.ok((select count(*) from public.public_trainers()) = 0, 'لا ظهور بعد الرفض');

-- إعادة إرسال ثم اعتماد
select t.as_user('00000000-0000-0000-0000-00000000f002');
select public.submit_profile_request(repeat('ع', 90), array['تربية', 'تفكير إبداعي'], 8, 'https://res.cloudinary.com/demo/image/upload/c.jpg');
select t.as_user('00000000-0000-0000-0000-00000000f001');
select public.review_profile_request((select id from public.instructor_profile_requests where status = 'pending'), true, null);
select t.denied($$select public.review_profile_request((select id from public.instructor_profile_requests where status = 'approved'), true, null)$$, 'لا مراجعة ثانية للطلب نفسه');
select t.ok((select count(*) from public.audit_logs where action = 'approve_profile') = 1, 'تدقيق الاعتماد');

-- الظهور العام: حقول آمنة فقط
select t.as_anon();
select t.ok((select count(*) from public.public_trainers()) = 1, 'يظهر المدرب المعتمد وحده');
select t.ok((select display_name from public.public_trainers()) = 'نهى', 'الاسم المعروض');
select t.ok((select to_jsonb(p)::text from public.public_trainers() p) !~ 'example\.test|01000000000|weekly|user_id|f002', 'لا بريد ولا هاتف ولا جدول ولا معرّف داخلي');
select t.denied($$select count(*) from public.instructors$$, 'الزائر لا يقرأ الجدول');

-- الإيقاف يخفي المدرب فورًا
select t.as_service();
update public.instructors set status = 'suspended' where id = '00000000-0000-0000-0000-00000000a001';
select t.as_anon();
select t.ok((select count(*) from public.public_trainers()) = 0, 'الموقوف لا يظهر');
select t.as_service();

-- الصورة اختيارية: ملف بلا صورة يُعتمد ويظهر بلا رابط صورة (الواجهة تعرض أفاتار رائد)
select t.as_user('00000000-0000-0000-0000-00000000f003');
select public.submit_profile_request(repeat('ص', 60), array['تفكير'], 4, null);
select t.as_user('00000000-0000-0000-0000-00000000f001');
select public.review_profile_request((select id from public.instructor_profile_requests where instructor_id = '00000000-0000-0000-0000-00000000a002' and status = 'pending'), true, null);
select t.as_anon();
select t.ok((select count(*) from public.public_trainers()) = 1, 'مدرب بلا صورة يظهر بعد الاعتماد');
select t.ok((select avatar_url is null from public.public_trainers()), 'بلا رابط صورة');
select t.as_service();
select t.ok((select avatar_url is null from public.instructors where id = '00000000-0000-0000-0000-00000000a002'), 'لم تُخترع صورة');
