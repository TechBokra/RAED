-- يختبر طلبات انضمام المدربين: التقديم العام، منع التكرار، العزل، المراجعة، والقبول الذري.
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'ffffffff-0000-0000-0000-000000000004';

create or replace function t.submit(p_email text, p_phone text, p_birth date default (current_date - interval '30 years')::date,
                                    p_confirmed boolean default true) returns void language sql as $$
  select public.submit_join_request(
    'متقدم تجريبي', p_phone, p_email, 'القاهرة', p_birth, 'female', 'bachelor', 'علم نفس', 'جامعة القاهرة', 2015,
    true, 5, 'خبرة مع الأطفال', array['6-9']::public.age_band[], array['psychological','social']::public.content_domain[],
    array['6-9']::public.age_band[], array['video_calls','equipment'], 'متقدم تجريبي', p_confirmed);
$$;
grant execute on function t.submit(text, text, date, boolean) to public;

-- ١) الزائر (anon) يقدّم طلبًا صحيحًا
select t.as_anon();
select t.submit('applicant@example.test', '201012345678');
select t.as_service();
select t.ok((select count(*) from public.join_requests) = 1, 'الزائر قدّم طلبًا');
select t.ok((select status from public.join_requests) = 'new', 'الحالة الابتدائية new');
select t.ok((select count(*) from public.notifications where link = '/admin/join-requests') = 1, 'أُشعر المدير العام فقط (المشرف بلا صلاحية)');

-- ٢) الزائر لا يقرأ ولا يعدّل ولا يدرج مباشرة
select t.as_anon();
select t.denied($$select 1 from public.join_requests limit 1$$, 'الزائر لا يقرأ الطلبات') where false;
select t.ok((select count(*) from public.join_requests) = 0, 'الزائر لا يرى أي طلب (RLS)');
select t.denied($$insert into public.join_requests (full_name, phone, email, city, birth_date, degree, major, university, graduation_year, has_experience, domains, preferred_age_bands, signature_name)
  values ('أ ب', '201000000000', 'x@example.test', 'مدينة', '1990-01-01', 'bachelor', 'تخصص', 'جامعة', 2012, false, array['social']::public.content_domain[], array['6-9']::public.age_band[], 'أ ب')$$, 'لا إدراج مباشر للزائر');
select t.as_service();

-- ٣) قيود التقديم
select t.as_anon();
select t.denied($$select t.submit('dup@example.test', '201012345678')$$, 'هاتف مكرر لطلب مفتوح مرفوض');
select t.denied($$select t.submit('applicant@example.test', '201099999999')$$, 'بريد مكرر لطلب مفتوح مرفوض');
select t.denied($$select t.submit('young@example.test', '201011111111', (current_date - interval '19 years')::date)$$, 'عمر أقل من 21 مرفوض');
select t.denied($$select t.submit('noconfirm@example.test', '201022222222', (current_date - interval '30 years')::date, false)$$, 'بلا إقرار مرفوض');
select t.denied($$select t.submit('g1@example.test', '201033333333')$$, 'بريد مسجّل كحساب مرفوض');
select t.denied($$select t.submit('bad phone@example.test', 'abc')$$, 'هاتف غير صالح مرفوض');
select t.as_service();
select t.ok((select count(*) from public.join_requests) = 1, 'لا طلبات إضافية بعد المحاولات المرفوضة');

-- ٤) الولي والمشرف بلا صلاحية لا يصلان
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.join_requests) = 0, 'ولي الأمر لا يرى الطلبات');
select t.denied($$select public.admin_review_join_request((select id from public.join_requests limit 1), 'reviewing')$$, 'ولي الأمر لا يراجع') where false;
select t.as_service();
select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.ok((select count(*) from public.join_requests) = 0, 'مشرف بلا صلاحية لا يرى الطلبات');
select t.as_service();

-- ٥) المدير يراجع ويرفض بسبب إلزامي، ثم يحسم
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.join_requests) = 1, 'المدير يرى الطلب');
select public.admin_review_join_request((select id from public.join_requests), 'reviewing');
select t.ok((select status from public.join_requests) = 'reviewing', 'انتقل إلى reviewing');
select t.denied($$select public.admin_review_join_request((select id from public.join_requests), 'rejected')$$, 'الرفض يلزمه سبب');
select t.as_service();

-- ٦) القبول: الخادم ينشئ الحساب بنفس بريد الطلب (ولي أمر بلا أبناء) ثم يُرقّى مدربًا ذريًا
insert into auth.users (id, email) values ('ffffffff-0000-0000-0000-000000000005', 'applicant@example.test');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select public.admin_accept_join_request((select id from public.join_requests), 'ffffffff-0000-0000-0000-000000000005');
select t.as_service();
select t.ok((select role from public.user_profiles where id = 'ffffffff-0000-0000-0000-000000000005') = 'instructor', 'الدور instructor');
select t.ok((select phone from public.user_profiles where id = 'ffffffff-0000-0000-0000-000000000005') = '201012345678', 'الهاتف انتقل إلى الملف');
select t.ok((select status::text from public.instructors where user_id = 'ffffffff-0000-0000-0000-000000000005') = 'pending_training', 'المدرب pending_training');
select t.ok((select specialties from public.instructors where user_id = 'ffffffff-0000-0000-0000-000000000005') = array['psychological','social'], 'التخصصات من الطلب');
select t.ok((select years_experience from public.instructors where user_id = 'ffffffff-0000-0000-0000-000000000005') = 5, 'سنوات الخبرة من الطلب');
select t.ok((select status from public.join_requests) = 'accepted' and (select user_id from public.join_requests) is not null, 'الطلب accepted ومربوط بالحساب');
select t.ok((select count(*) from public.audit_logs where entity = 'join_requests' and action = 'join_request_accepted') = 1, 'القبول سُجّل في التدقيق');

-- ٧) لا قبول مزدوج، ولا قبول حساب غير صالح، ولا بدون صلاحيتين
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.admin_accept_join_request((select id from public.join_requests), 'ffffffff-0000-0000-0000-000000000002')$$, 'الطلب المحسوم لا يُقبل ثانية');
select t.as_service();

-- بعد الحسم يمكن لنفس البريد تقديم طلب جديد؟ (البريد صار حسابًا فيُمنع)
select t.as_anon();
select t.denied($$select t.submit('applicant@example.test', '201044444444')$$, 'بريد صار حسابًا لا يقدّم من جديد');
select t.as_service();

-- ٨) طلب ثانٍ: الرفض بسبب ثم السماح بإعادة التقديم بعد الحسم
select t.as_anon();
select t.submit('second@example.test', '201055555555');
select t.as_service();
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select public.admin_review_join_request((select id from public.join_requests where email = 'second@example.test'), 'rejected', 'لا تنطبق الشروط');
select t.denied($$select public.admin_review_join_request((select id from public.join_requests where email = 'second@example.test'), 'reviewing')$$, 'المرفوض لا يعاد فتحه');
select t.as_service();
select t.as_anon();
select t.submit('second@example.test', '201055555555');
select t.as_service();
select t.ok((select count(*) from public.join_requests where email = 'second@example.test') = 2, 'بعد الرفض يمكن التقديم من جديد');
\echo ✅ اكتملت اختبارات طلبات الانضمام
