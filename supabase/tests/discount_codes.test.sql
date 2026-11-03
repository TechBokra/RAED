-- يختبر أكواد الخصم: الحساب من الخادم، الصلاحية، الحدود، التزامن (الحجز)، إرجاع الاستخدام، والعزل.
\set ON_ERROR_STOP on
\i ../seed/curriculum_psych_social_6_9.sql

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000003', 'g2@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'ffffffff-0000-0000-0000-000000000004';

update public.program_sessions set status = 'approved', approved_by = 'ffffffff-0000-0000-0000-000000000001', approved_at = now() where position <= 12;
update public.program_plans set is_active = true where sessions_count = 12;
update public.programs set is_active = true;

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-0000-0000-0000-0000000000a1', 'ffffffff-0000-0000-0000-000000000002', 'طفل ١', (current_date - interval '8 years 1 month')::date),
  ('cccccccc-0000-0000-0000-0000000000a2', 'ffffffff-0000-0000-0000-000000000003', 'طفل ٢', (current_date - interval '8 years 1 month')::date),
  ('cccccccc-0000-0000-0000-0000000000a3', 'ffffffff-0000-0000-0000-000000000002', 'طفل ٣', (current_date - interval '7 years 1 month')::date);

-- المدير ينشئ كودين: 20% بحد استخدام واحد، ومبلغ ثابت كبير يتجاوز السعر
select t.as_user('ffffffff-0000-0000-0000-000000000001');
insert into public.discount_codes (code, kind, value, max_uses, created_by)
values ('LAUNCH20', 'percent', 20, 1, 'ffffffff-0000-0000-0000-000000000001');
insert into public.discount_codes (code, kind, value, created_by)
values ('HUGE', 'fixed', 99999, 'ffffffff-0000-0000-0000-000000000001');
select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity = 'discount_codes' and action = 'create') = 2, 'إنشاء الأكواد سُجّل في التدقيق');

-- ولي الأمر لا يقرأ الجدول ولا يكتب فيه
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.discount_codes) = 0, 'ولي الأمر لا يرى أكواد الخصم');
select t.denied($$insert into public.discount_codes (code, kind, value) values ('MINE', 'percent', 100)$$, 'ولي الأمر لا ينشئ كود خصم');
select t.as_service();

-- إداري بلا صلاحية لا يرى ولا يكتب
select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.ok((select count(*) from public.discount_codes) = 0, 'إداري بلا صلاحية لا يرى الأكواد');
select t.as_service();

-- تطبيق 20% (الكود بأحرف صغيرة وبمسافات)، والمبلغ من الخادم رغم عبث العميل
select t.as_user('ffffffff-0000-0000-0000-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, amount, discount_amount, discount_code, preferred_slot)
select 'dddddddd-0000-0000-0000-0000000000b1', 'ffffffff-0000-0000-0000-000000000002',
       'cccccccc-0000-0000-0000-0000000000a1', id, 1, 7200, '  launch20 ', '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select discount_amount from public.enrollments where id = 'dddddddd-0000-0000-0000-0000000000b1') = 1440
        and (select amount from public.enrollments where id = 'dddddddd-0000-0000-0000-0000000000b1') = 5760
        and (select discount_code from public.enrollments where id = 'dddddddd-0000-0000-0000-0000000000b1') = 'LAUNCH20',
        '20% من 7200 = خصم 1440 ومبلغ 5760 من الخادم');
select t.ok((select uses_count from public.discount_codes where code = 'LAUNCH20') = 1, 'العدّاد زاد بواحد');

-- نفد الحد: ولي أمر آخر يُرفض بنفس رسالة الكود غير الصالح
select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, discount_code)
  select 'ffffffff-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-0000000000a2', id, 'LAUNCH20'
    from public.program_plans where sessions_count = 12$$, 'كود نفد حده');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, discount_code)
  select 'ffffffff-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-0000000000a2', id, 'NOPE'
    from public.program_plans where sessions_count = 12$$, 'كود غير موجود');
select t.as_service();

-- تزوير discount_code_id أو الخصم بلا كود: يُصفَّر
select t.as_user('ffffffff-0000-0000-0000-000000000003');
insert into public.enrollments (id, guardian_id, child_id, plan_id, discount_amount, discount_code_id, preferred_slot)
select 'dddddddd-0000-0000-0000-0000000000b2', 'ffffffff-0000-0000-0000-000000000003',
       'cccccccc-0000-0000-0000-0000000000a2', id, 7000, (select id from public.discount_codes where code = 'HUGE'), '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select discount_amount = 0 and discount_code_id is null and amount = 7200
               from public.enrollments where id = 'dddddddd-0000-0000-0000-0000000000b2'),
            'خصم أو معرّف كود مزوَّر من العميل يُصفَّر ويبقى السعر الكامل');

-- كود مبلغ ثابت أكبر من السعر: لا يتجاوزه (المبلغ صفر لا سالب)
select t.as_user('ffffffff-0000-0000-0000-000000000002');
insert into public.enrollments (id, guardian_id, child_id, plan_id, discount_code, preferred_slot)
select 'dddddddd-0000-0000-0000-0000000000b3', 'ffffffff-0000-0000-0000-000000000002',
       'cccccccc-0000-0000-0000-0000000000a3', id, 'HUGE', '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select discount_amount = 7200 and amount = 0 from public.enrollments where id = 'dddddddd-0000-0000-0000-0000000000b3'),
            'الخصم الثابت لا يتجاوز سعر الخطة');

-- لا تعديل لكود الاشتراك أو أثره من ولي الأمر
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$update public.enrollments set discount_code = null where id = 'dddddddd-0000-0000-0000-0000000000b1'$$, 'ولي الأمر لا يغيّر كود الاشتراك');
select t.denied($$update public.enrollments set discount_amount = 7200 where id = 'dddddddd-0000-0000-0000-0000000000b1'$$, 'ولي الأمر لا يغيّر الخصم');

-- إلغاء الاشتراك قبل التأكيد يُرجع الاستخدام
update public.enrollments set status = 'cancelled' where id = 'dddddddd-0000-0000-0000-0000000000b1';
select t.as_service();
select t.ok((select uses_count from public.discount_codes where code = 'LAUNCH20') = 0, 'إلغاء الاشتراك أرجع استخدام الكود');

-- ... فيصير الكود متاحًا من جديد
select t.as_user('ffffffff-0000-0000-0000-000000000003');
update public.enrollments set status = 'cancelled' where id = 'dddddddd-0000-0000-0000-0000000000b2';
insert into public.enrollments (guardian_id, child_id, plan_id, discount_code, preferred_slot)
select 'ffffffff-0000-0000-0000-000000000003', 'cccccccc-0000-0000-0000-0000000000a2', id, 'LAUNCH20', '{"day":6,"time":"17:00"}'::jsonb
  from public.program_plans where sessions_count = 12;
select t.as_service();
select t.ok((select uses_count from public.discount_codes where code = 'LAUNCH20') = 1, 'الكود المُرجَع قابل للاستخدام ثانية');

-- المدير: لا يعدّل القيمة ولا العدّاد؛ يوقف ويعدّل الحد، والتعديل مدقَّق
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$update public.discount_codes set value = 50 where code = 'LAUNCH20'$$, 'لا تعديل لقيمة الكود');
select t.denied($$update public.discount_codes set uses_count = 0 where code = 'LAUNCH20'$$, 'لا تعديل لعدّاد الاستخدام');
select t.denied($$update public.discount_codes set max_uses = 1, uses_count = 5 where code = 'HUGE'$$, 'لا يتجاوز العدّاد الحد');
update public.discount_codes set is_active = false where code = 'HUGE';
select t.as_service();
select t.ok((select count(*) from public.audit_logs where entity = 'discount_codes' and details -> 'changes' -> 'is_active' ->> 'to' = 'false') = 1, 'إيقاف الكود سُجّل');

select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, discount_code)
  select 'ffffffff-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-0000000000a3', id, 'HUGE'
    from public.program_plans where sessions_count = 12$$, 'كود موقوف مرفوض');
select t.as_service();

-- كود منتهي الصلاحية
select t.as_user('ffffffff-0000-0000-0000-000000000001');
insert into public.discount_codes (code, kind, value, valid_from, valid_until, created_by)
values ('OLD10', 'percent', 10, now() - interval '10 days', now() - interval '1 day', 'ffffffff-0000-0000-0000-000000000001');
select t.as_service();
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$insert into public.enrollments (guardian_id, child_id, plan_id, discount_code)
  select 'ffffffff-0000-0000-0000-000000000002', 'cccccccc-0000-0000-0000-0000000000a3', id, 'OLD10'
    from public.program_plans where sessions_count = 12$$, 'كود منتهي الصلاحية مرفوض');
select t.as_service();

-- قيود الجدول
select t.denied($$insert into public.discount_codes (code, kind, value) values ('PCT', 'percent', 150)$$, 'نسبة فوق 100 مرفوضة');
select t.denied($$insert into public.discount_codes (code, kind, value) values ('bad code', 'fixed', 10)$$, 'صيغة كود غير صالحة');
\echo ✅ اكتملت اختبارات أكواد الخصم
