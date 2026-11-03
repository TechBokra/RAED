-- يختبر مسار الدفع اليدوي: رفع الإيصال، تسليمه، وقرار الإداري، وعزل الملفات.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'boss@example.test'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'g1@example.test'),
  ('bbbbbbbb-0000-0000-0000-000000000003', 'g2@example.test'),
  ('bbbbbbbb-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'bbbbbbbb-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'bbbbbbbb-0000-0000-0000-000000000004'; -- بلا دور إداري = بلا صلاحيات

-- اعتماد أول 12 جلسة وتفعيل خطة 12
update public.program_sessions set status = 'approved', approved_by = 'bbbbbbbb-0000-0000-0000-000000000001', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002', 'طفل اختبار', (current_date - interval '8 years 1 month')::date);

-- ولي الأمر ينشئ اشتراكًا: المبلغ والحالة من القاعدة
select t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, amount, status, preferred_slot)
select 'dddddddd-0000-0000-0000-000000000001', 'bbbbbbbb-0000-0000-0000-000000000002',
       'cccccccc-0000-0000-0000-000000000001', id, 1, 'active', '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') = 'pending_payment'
        and (select amount from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') = 7200,
        'الحالة pending_payment والمبلغ 7200 من القاعدة رغم محاولة العبث');

-- تسليم بلا ملف مرفوع
do $$ begin
  perform t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
  begin
    perform public.submit_payment_receipt('dddddddd-0000-0000-0000-000000000001', 'instapay',
      'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r.jpg');
    raise exception 'FAIL: سُلِّم إيصال بلا ملف';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا تسليم بلا ملف مرفوع';
  end;
end $$;

-- رفع الملف: في مجلد الولي فقط
select t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', 'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r.jpg', 'bbbbbbbb-0000-0000-0000-000000000002');
do $$ begin
  begin
    insert into storage.objects (bucket_id, name, owner) values
      ('receipts', 'bbbbbbbb-0000-0000-0000-000000000003/x/r.jpg', 'bbbbbbbb-0000-0000-0000-000000000002');
    raise exception 'FAIL: رُفع ملف في مجلد غيره';
  exception when insufficient_privilege then raise notice 'ok - لا رفع في مجلد ولي أمر آخر';
  end;
end $$;
select t.as_service();

-- ولي أمر آخر لا يسلّم ولا يرى ملف غيره
select t.as_user('bbbbbbbb-0000-0000-0000-000000000003');
select t.ok((select count(*) from storage.objects where bucket_id = 'receipts') = 0, 'ولي أمر آخر لا يرى إيصال غيره');
do $$ begin
  begin
    perform public.submit_payment_receipt('dddddddd-0000-0000-0000-000000000001', 'instapay',
      'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r.jpg');
    raise exception 'FAIL: سلّم ولي أمر آخر إيصال غيره';
  exception when insufficient_privilege then perform t.as_service(); raise notice 'ok - ولي أمر آخر لا يسلّم إيصال اشتراك غيره';
  end;
end $$;

-- مسار مزوّر (من خارج مجلد الاشتراك) مرفوض
do $$ begin
  perform t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
  begin
    perform public.submit_payment_receipt('dddddddd-0000-0000-0000-000000000001', 'instapay', '../x.jpg');
    raise exception 'FAIL: مسار مزوّر قُبل';
  exception when check_violation then perform t.as_service(); raise notice 'ok - مسار الإيصال المزوّر مرفوض';
  end;
end $$;

-- تسليم صحيح
select t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
select public.submit_payment_receipt('dddddddd-0000-0000-0000-000000000001', 'instapay',
  'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r.jpg');
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') = 'awaiting_verification', 'تسليم الإيصال ينقل الحالة لبانتظار التأكيد');
select t.ok((select count(*) from public.notifications where recipient_id = 'bbbbbbbb-0000-0000-0000-000000000001' and link = '/admin/enrollments') = 1, 'المدير العام أُشعر');

-- ولي الأمر لا يؤكد دفع نفسه
do $$ begin
  perform t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
  begin
    perform public.admin_decide_payment('dddddddd-0000-0000-0000-000000000001', true, null);
    raise exception 'FAIL: ولي الأمر أكّد دفع نفسه';
  exception when insufficient_privilege then perform t.as_service(); raise notice 'ok - ولي الأمر لا يؤكد دفع نفسه';
  end;
end $$;
-- مشرف بلا صلاحية لا يؤكد
do $$ begin
  perform t.as_user('bbbbbbbb-0000-0000-0000-000000000004');
  begin
    perform public.admin_decide_payment('dddddddd-0000-0000-0000-000000000001', true, null);
    raise exception 'FAIL: مشرف بلا صلاحية أكّد';
  exception when insufficient_privilege then perform t.as_service(); raise notice 'ok - مشرف بلا canConfirmPayments لا يؤكد';
  end;
end $$;

-- المدير العام يرى الإيصال ويرفض مرة
select t.as_user('bbbbbbbb-0000-0000-0000-000000000001');
select t.ok((select count(*) from storage.objects where bucket_id = 'receipts') = 1, 'المدير العام يرى الإيصال');
select public.admin_decide_payment('dddddddd-0000-0000-0000-000000000001', false, 'الإيصال غير واضح');
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') = 'pending_payment'
        and (select receipt_path from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') is null, 'الرفض يعيد الاشتراك لانتظار الدفع ويمسح الإيصال');
select t.ok((select message from public.notifications where recipient_id = 'bbbbbbbb-0000-0000-0000-000000000002' order by created_at desc limit 1) = 'الإيصال غير واضح', 'ولي الأمر أُشعر بسبب الرفض');

-- إعادة التسليم ثم التأكيد: الجلسات تُولَّد
select t.as_user('bbbbbbbb-0000-0000-0000-000000000002');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', 'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r2.jpg', 'bbbbbbbb-0000-0000-0000-000000000002');
select public.submit_payment_receipt('dddddddd-0000-0000-0000-000000000001', 'vodafone_cash',
  'bbbbbbbb-0000-0000-0000-000000000002/dddddddd-0000-0000-0000-000000000001/r2.jpg');
select t.as_user('bbbbbbbb-0000-0000-0000-000000000001');
select public.admin_decide_payment('dddddddd-0000-0000-0000-000000000001', true, null);
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-0000-0000-0000-000000000001') = 'active', 'التأكيد يفعّل الاشتراك');
select t.ok((select count(*) from public.sessions where enrollment_id = 'dddddddd-0000-0000-0000-000000000001') = 12, 'وُلِّدت 12 جلسة للاشتراك');
select t.ok((select count(*) from public.audit_logs where entity = 'enrollments' and actor_id = 'bbbbbbbb-0000-0000-0000-000000000001') >= 2, 'قرارات الدفع سُجّلت في سجل التدقيق');

-- لا قرار ثانٍ على اشتراك مؤكَّد
do $$ begin
  perform t.as_user('bbbbbbbb-0000-0000-0000-000000000001');
  begin
    perform public.admin_decide_payment('dddddddd-0000-0000-0000-000000000001', true, null);
    raise exception 'FAIL: قرار ثانٍ على اشتراك نشط';
  exception when check_violation then perform t.as_service(); raise notice 'ok - لا قرار ثانٍ على اشتراك نشط';
  end;
end $$;
\echo ✅ اكتملت اختبارات الإيصالات
