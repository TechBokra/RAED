-- يختبر: تسجيل «مستخدم» 15–18، كود الربط، ربط ولي الأمر، حدّ المحاولات، وحراس الأعمدة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

-- ١) التسجيل: الدور من بيانات التسجيل فقط حين signup_kind = member وعمر 15–18
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0001', 'teen@example.test',
   jsonb_build_object('full_name', 'مراهق', 'signup_kind', 'member', 'birth_date', (current_date - interval '15 years')::date)),
  ('00000000-0000-0000-0000-0000000a0002', 'young@example.test',
   jsonb_build_object('full_name', 'صغير', 'signup_kind', 'member', 'birth_date', (current_date - interval '10 years')::date)),
  ('00000000-0000-0000-0000-0000000a0003', 'old@example.test',
   jsonb_build_object('full_name', 'كبير', 'signup_kind', 'member', 'birth_date', (current_date - interval '25 years')::date)),
  ('00000000-0000-0000-0000-0000000a0004', 'junk@example.test',
   jsonb_build_object('full_name', 'تالف', 'signup_kind', 'member', 'birth_date', 'ليس تاريخا')),
  ('00000000-0000-0000-0000-0000000a0005', 'nokind@example.test',
   jsonb_build_object('full_name', 'عادي', 'birth_date', (current_date - interval '15 years')::date)),
  ('00000000-0000-0000-0000-0000000a0006', 'sneaky@example.test',
   jsonb_build_object('full_name', 'متحايل', 'signup_kind', 'super_admin', 'role', 'super_admin', 'birth_date', (current_date - interval '15 years')::date)),
  ('00000000-0000-0000-0000-0000000a0007', 'adult18@example.test',
   jsonb_build_object('full_name', 'ثمانية عشر', 'signup_kind', 'member', 'birth_date', (current_date - interval '19 years' - interval '1 day')::date)),
  ('00000000-0000-0000-0000-0000000a0009', 'teen14@example.test',
   jsonb_build_object('full_name', 'أربعة عشر', 'signup_kind', 'member', 'birth_date', (current_date - interval '14 years')::date)),
  ('00000000-0000-0000-0000-0000000b0a01', 'g1@example.test', '{"full_name":"ولي أمر ١"}'),
  ('00000000-0000-0000-0000-0000000b0a02', 'g2@example.test', '{"full_name":"ولي أمر ٢"}'),
  ('00000000-0000-0000-0000-0000000b0a03', 'boss@example.test', '{}');
update public.user_profiles set role = 'super_admin' where id = '00000000-0000-0000-0000-0000000b0a03';

select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0001') = 'member', 'عمر 15 = مستخدم');
select t.ok((select birth_date is not null from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0001'), 'تاريخ الميلاد محفوظ');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0002') = 'guardian', 'عمر 10 لا يصير مستخدمًا');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0003') = 'guardian', 'عمر 25 لا يصير مستخدمًا');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0004') = 'guardian', 'تاريخ تالف = ولي أمر');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0005') = 'guardian', 'بلا signup_kind = ولي أمر');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0006') = 'guardian', 'لا تصعيد عبر بيانات التسجيل');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0007') = 'guardian', 'عمر 19 فأكثر = خارج النطاق');
select t.ok((select role from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0009') = 'guardian', 'عمر 14 لا يصير مستخدمًا (يضيفه ولي أمره)');
select t.ok((select birth_date is null from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0009'), 'ولا يُحفظ تاريخ ميلاده');

-- ٢) حراس الأعمدة: لا يغيّر المستخدم عمره ولا دوره
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$update public.user_profiles set birth_date = date '2000-01-01' where id = '00000000-0000-0000-0000-0000000a0001'$$, 'لا تغيير لتاريخ الميلاد');
select t.denied($$update public.user_profiles set role = 'guardian' where id = '00000000-0000-0000-0000-0000000a0001'$$, 'لا تغيير للدور');

-- ٣) توليد الكود
select t.as_user('00000000-0000-0000-0000-0000000b0a01');
select t.denied($$select public.create_member_link_code()$$, 'ولي الأمر لا يولّد كود مستخدم');
select t.as_user('00000000-0000-0000-0000-0000000a0001');
create temp table codes (n int, code text);
grant all on codes to public;
insert into codes select 1, public.create_member_link_code() ->> 'code';
select t.ok((select code ~ '^[A-Z2-9]{8}$' from codes where n = 1), 'شكل الكود صحيح');
insert into codes select 2, public.create_member_link_code() ->> 'code';
select t.ok((select count(*) from public.member_link_codes where used_at is null) = 1, 'الكود الجديد يُبطل القديم');
select t.ok((select code from codes where n = 2) = (select code from public.member_link_codes), 'المستخدم يقرأ كوده');
select t.denied($$insert into public.member_link_codes (member_id, code, expires_at) values ('00000000-0000-0000-0000-0000000a0001', 'ABCDEFGH', now() + interval '1 day')$$, 'لا إنشاء مباشر للأكواد');

select t.as_user('00000000-0000-0000-0000-0000000b0a01');
select t.ok((select count(*) from public.member_link_codes) = 0, 'ولي الأمر لا يقرأ أكواد غيره');
select t.as_user('00000000-0000-0000-0000-0000000a0003');
select t.denied($$select public.create_member_link_code()$$, 'غير المستخدم لا يولّد كودًا');

-- ٤) المعاينة والربط
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.denied($$select public.redeem_member_link('ABCD2345')$$, 'المستخدم لا يربط نفسه');
select t.denied($$select public.preview_member_link('ABCD2345')$$, 'المستخدم لا يعاين');

select t.as_user('00000000-0000-0000-0000-0000000b0a01');
select t.ok((public.preview_member_link('ZZZZZZZZ') ->> 'status') = 'invalid', 'كود خاطئ = invalid');
select t.ok((public.preview_member_link((select code from codes where n = 1)) ->> 'status') = 'invalid', 'الكود القديم المُبطَل = invalid');
select t.ok((public.preview_member_link((select lower(substr(code, 1, 4)) || '-' || substr(code, 5) from codes where n = 2)) ->> 'status') = 'ok', 'يقبل أحرفًا صغيرة وشرطة');
select t.ok((public.preview_member_link((select code from codes where n = 2)) ->> 'member_name') = 'مراهق', 'المعاينة تعرض الاسم');
select t.ok((public.preview_member_link((select code from codes where n = 2)) ->> 'age')::int = 15, 'والعمر');
select t.ok((select count(*) from public.child_profiles) = 0, 'المعاينة لا تنشئ شيئًا');

-- ولي أمر آخر يربط أولًا بنجاح؛ الكود يُستهلك
select t.as_user('00000000-0000-0000-0000-0000000b0a02');
select t.ok((public.redeem_member_link((select code from codes where n = 2)) ->> 'status') = 'ok', 'الربط ينجح');
select t.ok((select guardian_id from public.child_profiles) = '00000000-0000-0000-0000-0000000b0a02', 'ملف الطفل تحت ولي الأمر الذي ربط');
select t.ok((select account_profile_id from public.child_profiles) = '00000000-0000-0000-0000-0000000a0001', 'ومربوط بحساب المستخدم');
select t.ok((select birth_date from public.child_profiles) = (select birth_date from public.user_profiles where id = '00000000-0000-0000-0000-0000000a0001'), 'تاريخ الميلاد منسوخ');
select t.ok((public.redeem_member_link((select code from codes where n = 2)) ->> 'status') = 'invalid', 'الكود لا يُستعمل مرتين');

select t.as_user('00000000-0000-0000-0000-0000000b0a01');
select t.ok((select count(*) from public.child_profiles) = 0, 'ولي أمر آخر لا يرى الملف');

-- المستخدم يرى ملفه ويعمل my_child_ids
select t.as_user('00000000-0000-0000-0000-0000000a0001');
select t.ok((select count(*) from public.child_profiles) = 1, 'المستخدم يرى ملفه');
select t.ok(cardinality(public.my_child_ids()) = 1, 'my_child_ids تشمل ملفه');
select t.denied($$select public.create_member_link_code()$$, 'بعد الربط لا كود جديد');
update public.child_profiles set guardian_id = '00000000-0000-0000-0000-0000000b0a01';
select t.ok((select guardian_id from public.child_profiles) = '00000000-0000-0000-0000-0000000b0a02', 'لا يغيّر ولي أمره (لا سياسة تعديل له)');

select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000a0001' and link = '/student') = 1, 'المستخدم يُبلَّغ بالربط');
select t.ok((select count(*) from public.audit_logs where action = 'member_linked') = 1, 'الربط مسجَّل في التدقيق');

-- ٥) حدّ المحاولات
select t.as_user('00000000-0000-0000-0000-0000000b0a01');
do $$
declare i int;
begin
  for i in 1..8 loop
    perform public.preview_member_link('BADCODE' || i);
  end loop;
end $$;
select t.ok((public.preview_member_link('ABCDEFGH') ->> 'status') = 'throttled', 'بعد 8 فشل = throttled');
select t.ok((public.redeem_member_link('ABCDEFGH') ->> 'status') = 'throttled', 'والربط كذلك');
select t.as_user('00000000-0000-0000-0000-0000000b0a02');
select t.ok((public.preview_member_link('ABCDEFGH') ->> 'status') = 'invalid', 'الحدّ لكل ولي أمر على حدة');

-- ٦) كود منتهٍ
select t.as_service();
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000a0008', 'teen2@example.test',
   jsonb_build_object('full_name', 'مراهقة', 'signup_kind', 'member', 'birth_date', (current_date - interval '16 years')::date));
select t.as_user('00000000-0000-0000-0000-0000000a0008');
insert into codes select 3, public.create_member_link_code() ->> 'code';
select t.as_service();
update public.member_link_codes set expires_at = now() - interval '1 hour' where member_id = '00000000-0000-0000-0000-0000000a0008';
select t.as_user('00000000-0000-0000-0000-0000000b0a02');
select t.ok((public.redeem_member_link((select code from codes where n = 3)) ->> 'status') = 'expired', 'الكود المنتهي = expired');

-- ٧) المستخدم غير المربوط لا يرى شيئًا ولا يستطيع الاشتراك
select t.as_user('00000000-0000-0000-0000-0000000a0008');
select t.ok((select count(*) from public.child_profiles) = 0, 'غير المربوط بلا ملفات');
select t.ok((select count(*) from public.enrollments) = 0, 'ولا اشتراكات');
select t.denied($$insert into public.child_profiles (guardian_id, full_name, birth_date) values ('00000000-0000-0000-0000-0000000a0008', 'أنا', date '2012-01-01')$$, 'المستخدم لا يملك ملف طفل (ليس ولي أمر)');

select t.as_service();
select '✅ member_accounts' as result;
