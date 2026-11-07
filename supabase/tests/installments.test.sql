-- يختبر الأقساط وإعدادات المال: التقسيم الدقيق، التفعيل بالقسط الأول، الأقساط اللاحقة، التأخر والإيقاف، بوابة الدفع، الصلاحيات والخصوصية.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-000000000001', 'boss@example.test'),
  ('11111111-1111-1111-1111-000000000002', 'g1@example.test'),
  ('11111111-1111-1111-1111-000000000003', 'g2@example.test'),
  ('11111111-1111-1111-1111-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = '11111111-1111-1111-1111-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = '11111111-1111-1111-1111-000000000004';

update public.program_sessions set status = 'approved', approved_by = '11111111-1111-1111-1111-000000000001', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-1111-0000-0000-0000000000a1', '11111111-1111-1111-1111-000000000002', 'طفل ١', (current_date - interval '8 years 1 month')::date),
  ('cccccccc-1111-0000-0000-0000000000a2', '11111111-1111-1111-1111-000000000002', 'طفل ٢', (current_date - interval '7 years 1 month')::date),
  ('cccccccc-1111-0000-0000-0000000000a3', '11111111-1111-1111-1111-000000000003', 'طفل ٣', (current_date - interval '8 years 1 month')::date);

-- ── الدوال الخالصة ─────────────────────────────────────────────
select t.ok((select array_agg(amount order by seq) from public.split_installments(100.01, array[33.33, 33.33, 33.34]::numeric[], current_date, 30))
            = array[33.33, 33.33, 33.35]::numeric[], 'التقسيم: الأخير يمتص فرق التقريب');
select t.ok((select sum(amount) from public.split_installments(5761.37, array[40, 30, 30]::numeric[], current_date, 30)) = 5761.37,
            'مجموع الأقساط = المبلغ تمامًا');
select t.ok(not public.installment_percents_ok(array[50, 40]::numeric[]), 'نسب مجموعها 90 مرفوضة');
select t.ok(not public.installment_percents_ok(array[100]::numeric[]), 'قسط واحد ليس تقسيطًا');

-- ── الإعدادات: الصلاحية والتحقق والخصوصية ─────────────────────
select t.as_user('11111111-1111-1111-1111-000000000004');
select t.denied($$select public.admin_set_finance_setting('installments.config', '{"enabled":true,"graceDays":7,"remindDaysBefore":3,"autoPause":false}')$$,
  'إداري بلا صلاحية لا يغيّر إعدادات المال');
select t.as_service();

select t.as_user('11111111-1111-1111-1111-000000000001');
select t.denied($$select public.admin_set_finance_setting('installments.config', '{"enabled":true,"graceDays":-1,"remindDaysBefore":3,"autoPause":false}')$$, 'مهلة سالبة مرفوضة');
select t.denied($$select public.admin_set_finance_setting('installments.config', '{"enabled":"yes","graceDays":7,"remindDaysBefore":3,"autoPause":false}')$$, 'قيمة منطقية مزوّرة مرفوضة');
select t.denied($$select public.admin_set_finance_setting('finance.costs', '{"trainerSessionRate":-5,"supervisorSessionRate":50}')$$, 'أجر سالب مرفوض');
select t.denied($$select public.admin_set_finance_setting('other.key', '{"a":1}')$$, 'مفتاح خارج القائمة مرفوض');
select public.admin_set_finance_setting('finance.costs', '{"trainerSessionRate":100,"supervisorSessionRate":50}');
select public.admin_set_finance_setting('payments.config', '{"provider":"manual","methods":["instapay","vodafone_cash"]}');
select t.as_service();

-- الأقساط مغلقة افتراضيًا: لا نماذج متاحة
select t.as_user('11111111-1111-1111-1111-000000000001');
insert into public.installment_schemes (name, percents, interval_days, created_by)
values ('نصفان', array[50, 50], 30, '11111111-1111-1111-1111-000000000001'),
       ('ثلاث دفعات', array[40, 30, 30], 30, '11111111-1111-1111-1111-000000000001');
select t.denied($$insert into public.installment_schemes (name, percents) values ('خاطئ', array[60, 20])$$, 'نموذج نسبه لا تساوي 100 مرفوض');
select t.as_service();

select set_config('t.scheme', (select id::text from public.installment_schemes where name = 'نصفان'), false);
select t.as_user('11111111-1111-1111-1111-000000000002');
select t.ok((select count(*) from public.available_installment_schemes()) = 0, 'والتقسيط مغلق: لا نماذج لولي الأمر');
select t.ok((select count(*) from public.installment_schemes) = 0, 'ولي الأمر لا يقرأ جدول النماذج مباشرة');
select t.denied($$insert into public.installment_schemes (name, percents) values ('مني', array[50, 50])$$, 'ولي الأمر لا ينشئ نموذجًا');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, installment_scheme_id)
  select '11111111-1111-1111-1111-000000000002', 'cccccccc-1111-0000-0000-0000000000a1', p.id, current_setting('t.scheme')::uuid
    from public.program_plans p where p.sessions_count = 12$$, 'اشتراك بنموذج تقسيط والميزة مغلقة');
select t.as_service();

-- الإدارة تفتح التقسيط
select t.as_user('11111111-1111-1111-1111-000000000001');
select public.admin_set_finance_setting('installments.config', '{"enabled":true,"graceDays":7,"remindDaysBefore":3,"autoPause":false}');
select t.as_service();
select t.ok((select is_public from public.site_settings where key = 'installments.config'), 'إعداد الأقساط عام');
select t.ok(not (select is_public from public.site_settings where key = 'finance.costs'), 'تكلفة المدرب غير عامة');
select t.ok((select count(*) from public.audit_logs where entity = 'site_settings' and details::text like '%trainerSessionRate%') = 0,
            'التدقيق لا يخزّن قيم التكلفة');

select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'finance.costs') = 0, 'الزائر لا يرى تكلفة المدرب');
select t.as_service();

select t.as_user('11111111-1111-1111-1111-000000000002');
select t.ok((select count(*) from public.available_installment_schemes()) = 2, 'بعد الفتح: نموذجان متاحان');
select t.ok((select count(*) from public.site_settings where key = 'finance.costs') = 0, 'ولي الأمر لا يرى تكلفة المدرب');
select t.as_service();

-- ── اشتراك بدفع كامل: قسط واحد ────────────────────────────────
select t.as_user('11111111-1111-1111-1111-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, preferred_slot)
select 'dddddddd-1111-0000-0000-000000000001', '11111111-1111-1111-1111-000000000002',
       'cccccccc-1111-0000-0000-0000000000a2', id, '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select count(*) from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000001') = 1
        and (select amount from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000001') = 7200,
        'الدفع الكامل: قسط واحد بكامل المبلغ');

-- ── اشتراك بثلاث دفعات + كود خصم ─────────────────────────────
select t.as_user('11111111-1111-1111-1111-000000000001');
insert into public.discount_codes (code, kind, value, created_by)
values ('SEASON20', 'percent', 20, '11111111-1111-1111-1111-000000000001');
select t.as_service();

select set_config('t.scheme3', (select id::text from public.installment_schemes where name = 'ثلاث دفعات'), false);
select t.as_user('11111111-1111-1111-1111-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, discount_code, installment_scheme_id, preferred_slot)
select 'dddddddd-1111-0000-0000-000000000002', '11111111-1111-1111-1111-000000000002',
       'cccccccc-1111-0000-0000-0000000000a1', p.id, 'SEASON20',
       current_setting('t.scheme3')::uuid, '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans p where p.sessions_count = 12;
select t.as_service();

select t.ok((select amount from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000002') = 5760, 'المبلغ بعد خصم 20% = 5760');
select t.ok((select array_agg(amount order by seq) from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002')
            = array[2304, 1728, 1728]::numeric[], 'الأقساط 40/30/30 من المبلغ بعد الخصم');
select t.ok((select due_on - lag_due from (select due_on, lag(due_on) over (order by seq) as lag_due, seq
               from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002') x where seq = 2) = 30,
            'الفاصل بين القسطين 30 يومًا');

-- حد الكود لكل ولي أمر (مرة واحدة افتراضيًا)
select t.as_user('11111111-1111-1111-1111-000000000002');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, discount_code)
  select '11111111-1111-1111-1111-000000000002', 'cccccccc-1111-0000-0000-0000000000a2', p.id, 'SEASON20'
    from public.program_plans p where p.sessions_count = 12$$, 'نفس الكود مرتين لنفس ولي الأمر');
select t.as_service();
select t.ok((select uses_count from public.discount_codes where code = 'SEASON20') = 1, 'رفض الاستخدام الثاني لم يستهلك العدّاد');
select t.as_user('11111111-1111-1111-1111-000000000003');
insert into public.enrollments (id, guardian_id, child_id, plan_id, discount_code, preferred_slot)
select 'dddddddd-1111-0000-0000-000000000003', '11111111-1111-1111-1111-000000000003',
       'cccccccc-1111-0000-0000-0000000000a3', p.id, 'SEASON20', '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans p where p.sessions_count = 12;
select t.as_service();
select t.ok((select uses_count from public.discount_codes where code = 'SEASON20') = 2, 'ولي أمر آخر يستخدم الكود نفسه');

-- ── العزل والكتابة المباشرة ───────────────────────────────────
select t.as_user('11111111-1111-1111-1111-000000000003');
select t.ok((select count(*) from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002') = 0, 'ولي أمر آخر لا يرى أقساط غيره');
select t.as_service();
select t.as_user('11111111-1111-1111-1111-000000000002');
select t.ok((select count(*) from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002') = 3, 'ولي الأمر يرى أقساط اشتراكه');
select t.denied($$update public.enrollment_installments set status = 'paid' where enrollment_id = 'dddddddd-1111-0000-0000-000000000002'$$, 'ولي الأمر لا يعلّم قسطًا مدفوعًا');
select t.denied($$insert into public.enrollment_installments (enrollment_id, seq, amount, due_on) values ('dddddddd-1111-0000-0000-000000000002', 4, 1, current_date)$$, 'لا إدراج مباشر للأقساط');
select t.denied($$update public.enrollments set installment_scheme_id = null where id = 'dddddddd-1111-0000-0000-000000000002'$$, 'تغيير نموذج التقسيط بعد الاشتراك مرفوض');
select t.as_service();

-- ── القسط الأول يفعّل الاشتراك عبر مسار الإيصال القائم ───────
select t.as_user('11111111-1111-1111-1111-000000000002');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/r1.jpg', '11111111-1111-1111-1111-000000000002');
select public.submit_payment_receipt('dddddddd-1111-0000-0000-000000000002', 'instapay',
  '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/r1.jpg');
select t.as_service();
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 1) = 'awaiting_verification',
            'تسليم الإيصال يعلّم القسط الأول بانتظار التأكيد');

select t.as_user('11111111-1111-1111-1111-000000000001');
select public.admin_decide_payment('dddddddd-1111-0000-0000-000000000002', true, null);
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000002') = 'active', 'تأكيد القسط الأول يفعّل الاشتراك');
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 1) = 'paid', 'القسط الأول مدفوع');
select t.ok((select count(*) from public.sessions where enrollment_id = 'dddddddd-1111-0000-0000-000000000002') = 12, 'وتولّدت الجلسات');

-- ── القسط الثاني: لا إيصال قبل التفعيل للأول، ثم المسار الكامل ──
select t.as_user('11111111-1111-1111-1111-000000000002');
select t.denied($$select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 1), 'instapay', 'x')$$,
  'القسط الأول لا يمر بمسار الأقساط اللاحقة');
select t.denied($$select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), 'instapay', '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/none.jpg')$$,
  'إيصال بلا ملف مرفوع');
select t.denied($$select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), 'cash', 'x')$$,
  'طريقة دفع غير مسموحة');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/r2.jpg', '11111111-1111-1111-1111-000000000002');
select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2),
  'vodafone_cash', '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/r2.jpg');
select t.as_service();
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2) = 'awaiting_verification', 'القسط الثاني بانتظار التأكيد');

-- ولي أمر آخر لا يسلّم لقسط غيره
select t.as_user('11111111-1111-1111-1111-000000000003');
select t.denied($$select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 'instapay', 'x')$$,
  'لا تسليم لقسط ولي أمر آخر');
select t.as_service();

-- إداري بلا صلاحية لا يقرر
select t.as_user('11111111-1111-1111-1111-000000000004');
select t.denied($$select public.admin_decide_installment((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), true, null)$$,
  'إداري بلا canConfirmPayments لا يؤكد قسطًا');
select t.as_service();

-- رفض ثم إعادة
select t.as_user('11111111-1111-1111-1111-000000000001');
select public.admin_decide_installment((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), false, 'الإيصال غير واضح');
select t.as_service();
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2) = 'pending'
        and (select receipt_path from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2) is null,
        'الرفض يعيد القسط معلّقًا ويمسح الإيصال');

-- ── التذكير والتأخر والإيقاف ───────────────────────────────────
update public.enrollment_installments set due_on = current_date + 2
 where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2;
select t.ok((public.process_installment_reminders() ->> 'reminded')::int = 1, 'تذكير قسط يستحق خلال 3 أيام');
select t.ok((public.process_installment_reminders() ->> 'reminded')::int = 0, 'التذكير لا يتكرر');

update public.enrollment_installments set due_on = current_date - 10
 where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2;
select t.ok((public.process_installment_reminders() ->> 'late')::int = 1, 'تنبيه تأخر');
select t.ok((public.process_installment_reminders() ->> 'late')::int = 0, 'تنبيه التأخر لا يتكرر');
select set_config('t.res', public.process_installment_reminders()::text, false);
select t.ok((current_setting('t.res')::jsonb ->> 'paused')::int = 0
        and (select status::text from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000002') = 'active',
        'الإيقاف التلقائي مغلق افتراضيًا');

select t.as_user('11111111-1111-1111-1111-000000000001');
select t.ok((public.admin_kpis() -> 'money' ->> 'overdue')::numeric = 1728, 'مؤشر المتأخرات = القسط المتأخر');
select public.admin_set_finance_setting('installments.config', '{"enabled":true,"graceDays":7,"remindDaysBefore":3,"autoPause":true}');
select t.as_service();
select set_config('t.res', public.process_installment_reminders()::text, false);
select t.ok((current_setting('t.res')::jsonb ->> 'paused')::int = 1
        and (select status::text from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000002') = 'paused',
        'بعد المهلة والإيقاف التلقائي المفعّل: يُوقَف الاشتراك');
select t.ok((select caused_pause from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), 'القسط المتأخر وُسم سببًا للإيقاف');

-- دفع القسط المتأخر ثم تأكيده يعيد التفعيل تلقائيًا
select t.as_user('11111111-1111-1111-1111-000000000002');
select public.submit_installment_receipt((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2),
  'vodafone_cash', '11111111-1111-1111-1111-000000000002/dddddddd-1111-0000-0000-000000000002/r2.jpg');
select t.as_service();
select t.as_user('11111111-1111-1111-1111-000000000001');
select public.admin_decide_installment((select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 2), true, null);
select t.as_service();
select t.ok((select status::text from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000002') = 'active', 'تأكيد القسط المتأخر يعيد الاشتراك');
select t.ok((select count(*) from public.sessions where enrollment_id = 'dddddddd-1111-0000-0000-000000000002') = 12, 'إعادة التفعيل لا تكرّر الجلسات');

-- ── بوابة الدفع (للخدمة فقط) ──────────────────────────────────
select t.as_user('11111111-1111-1111-1111-000000000001');
select t.denied($$select public.record_gateway_installment_payment('evt_x', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 172800, 'cs_x', '{}')$$,
  'حتى المدير لا يستدعي دالة البوابة (للخدمة فقط)');
select t.as_service();

select t.ok((public.record_gateway_installment_payment('evt_1', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 100, 'cs_1', '{}') ->> 'outcome') = 'amount_mismatch',
  'مبلغ مختلف لا يُسجَّل دفعًا');
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3) = 'pending', 'والقسط بقي معلّقًا');
select t.ok((public.record_gateway_installment_payment('evt_2', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 172800, 'cs_2', '{}') ->> 'outcome') = 'paid',
  'مبلغ مطابق: يُسجَّل دفعًا');
select t.ok((public.record_gateway_installment_payment('evt_2', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 172800, 'cs_2', '{}') ->> 'outcome') = 'duplicate',
  'نفس الحدث مرة ثانية: مكرر');
select t.ok((select provider from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3) = 'xpay', 'وُسم مزوّد الدفع');
select t.ok((public.record_gateway_installment_payment('evt_3', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000002' and seq = 3), 172800, 'cs_3', '{}') ->> 'outcome') = 'already_settled',
  'قسط مدفوع مسبقًا لا يُدفع ثانية');
select t.ok((public.record_gateway_installment_payment('evt_4', 'checkout.session.completed', gen_random_uuid(), 1, 'cs_4', '{}') ->> 'outcome') = 'installment_not_found',
  'قسط غير موجود');

-- القسط الأول من البوابة يفعّل اشتراكًا جديدًا
select set_config('t.res', public.record_gateway_installment_payment('evt_5', 'checkout.session.completed',
  (select id from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000001' and seq = 1), 720000, 'cs_5', '{}')::text, false);
select t.ok((current_setting('t.res')::jsonb ->> 'outcome') = 'paid'
  and (select status::text from public.enrollments where id = 'dddddddd-1111-0000-0000-000000000001') = 'active',
  'دفع القسط الأول من البوابة يفعّل الاشتراك');

-- ── الإلغاء يلغي المتبقي، والمؤشرات من الأقساط المؤكدة ────────
select t.as_user('11111111-1111-1111-1111-000000000003');
update public.enrollments set status = 'cancelled' where id = 'dddddddd-1111-0000-0000-000000000003';
select t.as_service();
select t.ok((select status from public.enrollment_installments where enrollment_id = 'dddddddd-1111-0000-0000-000000000003') = 'cancelled', 'إلغاء الاشتراك يلغي أقساطه');

select t.as_user('11111111-1111-1111-1111-000000000001');
select t.ok((public.admin_kpis() -> 'money' ->> 'confirmed_total')::numeric = 7200 + 2304 + 1728 + 1728,
            'الإيراد المؤكد = مجموع الأقساط المدفوعة فقط');
select t.ok((public.admin_kpis() -> 'money' ->> 'overdue')::numeric = 0, 'لا متأخرات بعد السداد');
select t.as_service();
