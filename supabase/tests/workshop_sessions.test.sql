-- يختبر جدولة الورش وحجز المقاعد: السعة والخصم الفوري وانتهاء مهلة الدفع والإيصال وقرار الإدارة والإلغاء والعزل.
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000003', 'g2@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test'),
  ('ffffffff-0000-0000-0000-000000000005', 'g3@example.test');
update public.user_profiles set role = 'super_admin', full_name = 'الأستاذة منى' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor', full_name = 'مشرف الجودة' where id = 'ffffffff-0000-0000-0000-000000000004';
insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('cccccccc-0000-0000-0000-000000000001', 'ffffffff-0000-0000-0000-000000000002', 'ابن أول', (current_date - interval '8 years 1 month')::date),
  ('cccccccc-0000-0000-0000-000000000002', 'ffffffff-0000-0000-0000-000000000003', 'ابن ثانٍ', (current_date - interval '12 years 1 month')::date);

insert into public.offerings (id, slug, kind, title, age_min, age_max, goal, source, status) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'ws-test-pub', 'workshop', 'ورشة منشورة', 6, 9, 'هدف', 'م', 'published'),
  ('eeeeeeee-0000-0000-0000-000000000002', 'ws-test-draft', 'workshop', 'ورشة مسودة', 6, 9, 'هدف', 'م', 'draft');

-- ١) الإضافة: الإدارة فقط، وبموعد مستقبلي
select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 2, 200, 'ffffffff-0000-0000-0000-000000000001'::uuid, null, null)$$, 'مشرف بلا صلاحية لا يضيف موعدًا');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() - interval '1 day', 90, 2, 200, 'ffffffff-0000-0000-0000-000000000001'::uuid, null, null)$$, 'لا موعد في الماضي');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 0, 200, 'ffffffff-0000-0000-0000-000000000001'::uuid, null, null)$$, 'السعة 1 على الأقل');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 2, 200, 'ffffffff-0000-0000-0000-000000000002'::uuid, null, null)$$, 'ولي أمر لا يصلح قائمًا على الورشة');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 2, 200, null, null, null)$$, 'القائم على الورشة مطلوب');
select t.denied($$select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 2, 200, 'ffffffff-0000-0000-0000-00000000dead'::uuid, null, null)$$, 'حساب غير موجود لا يصلح قائمًا');
select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '5 days', 90, 2, 200, 'ffffffff-0000-0000-0000-000000000001'::uuid, 'د. ضيف', 'خبير في التربية') as id \gset s1_
select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000002', now() + interval '6 days', 90, 5, 100, 'ffffffff-0000-0000-0000-000000000004'::uuid, null, null) as id \gset sdraft_
select public.admin_add_workshop_session('eeeeeeee-0000-0000-0000-000000000001', now() + interval '7 days', 60, 3, 0, 'ffffffff-0000-0000-0000-000000000004'::uuid, null, null) as id \gset sfree_
select t.ok((select count(*) from public.audit_logs where entity = 'workshop_sessions' and action = 'create') = 3, 'إضافة المواعيد تُسجَّل في التدقيق');

-- ٢) العرض العام: القادمة لورش منشورة فقط، بالقائم والضيف
select t.as_anon();
select t.ok((select count(*) from public.public_workshop_sessions()) = 2, 'الزائر يرى موعدي الورشة المنشورة فقط (لا مسودة)');
select t.ok((select host_name from public.public_workshop_sessions() where id = :'s1_id') = 'الأستاذة منى'
        and (select guest_name from public.public_workshop_sessions() where id = :'s1_id') = 'د. ضيف', 'القائم والضيف يظهران');
select t.ok((select seats_left from public.public_workshop_sessions() where id = :'s1_id') = 2, 'المقاعد المتاحة 2');
select t.denied($$select public.book_workshop('$$ || :'s1_id' || $$')$$, 'الزائر لا يحجز');
select t.denied($$insert into public.workshop_sessions (offering_id, starts_at, capacity, host_name) values ('eeeeeeee-0000-0000-0000-000000000001', now() + interval '1 day', 1, 'مدرب')$$, 'لا كتابة مباشرة للمواعيد');

-- قائمة من يصلح قائمًا: الفريق فقط وبصلاحية المحتوى
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.admin_workshop_hosts()) = 2, 'القائمة: الإداري والمشرف فقط (لا ولي أمر)');
select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.denied($$select * from public.admin_workshop_hosts()$$, 'مشرف بلا صلاحية المحتوى لا يقرأ القائمة');
select t.as_anon();

-- ٣) الحجز بدفع: يُخصم المقعد فورًا
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.book_workshop(:'s1_id', 'cccccccc-0000-0000-0000-000000000001') as id \gset b1_
select t.ok((select status from public.my_workshop_bookings() where booking_id = :'b1_id') = 'pending_payment'
        and (select amount from public.my_workshop_bookings() where booking_id = :'b1_id') = 200, 'حجز بانتظار الدفع بسعر الموعد');
select t.as_anon();
select t.ok((select seats_left from public.public_workshop_sessions() where id = :'s1_id') = 1, 'خُصم مقعد عند الحجز (يبقى 1)');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.book_workshop('$$ || :'s1_id' || $$', 'cccccccc-0000-0000-0000-000000000001')$$, 'لا حجز مكرر لنفس الابن');

-- عمر خارج الفئة، وابن ليس له
select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.denied($$select public.book_workshop('$$ || :'s1_id' || $$', 'cccccccc-0000-0000-0000-000000000002')$$, 'ابن عمره 12 خارج فئة 6–9');
select t.denied($$select public.book_workshop('$$ || :'s1_id' || $$', 'cccccccc-0000-0000-0000-000000000001')$$, 'لا حجز لابن غيرك');
select public.book_workshop(:'s1_id') as id \gset b2_
select t.as_anon();
select t.ok((select seats_left from public.public_workshop_sessions() where id = :'s1_id') = 0, 'المقاعد نفدت');

-- ٤) الامتلاء، ثم انتهاء مهلة الدفع يُرجع المقعد
select t.as_user('ffffffff-0000-0000-0000-000000000005');
select t.denied($$select public.book_workshop('$$ || :'s1_id' || $$')$$, 'لا حجز بعد اكتمال المقاعد');
select t.as_service();
update public.workshop_bookings set hold_expires_at = now() - interval '1 minute' where id = :'b2_id';
select t.as_anon();
select t.ok((select seats_left from public.public_workshop_sessions() where id = :'s1_id') = 1, 'انتهاء مهلة الدفع يُرجع المقعد تلقائيًا');
select t.as_user('ffffffff-0000-0000-0000-000000000005');
select public.book_workshop(:'s1_id') as id \gset b3_
select t.as_user('ffffffff-0000-0000-0000-000000000003');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', 'ffffffff-0000-0000-0000-000000000003/' || :'b2_id' || '/r.jpg', 'ffffffff-0000-0000-0000-000000000003');
select t.denied($$select public.submit_workshop_receipt('$$ || :'b2_id' || $$', 'instapay', 'ffffffff-0000-0000-0000-000000000003/$$ || :'b2_id' || $$/r.jpg')$$, 'حجز منتهي المهلة لا يُحيا بعد امتلاء المقاعد');

-- ٥) الإيصال: مساره وعزله
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.submit_workshop_receipt('$$ || :'b1_id' || $$', 'instapay', 'ffffffff-0000-0000-0000-000000000002/$$ || :'b1_id' || $$/r.jpg')$$, 'لا تسليم بلا ملف مرفوع');
insert into storage.objects (bucket_id, name, owner) values
  ('receipts', 'ffffffff-0000-0000-0000-000000000002/' || :'b1_id' || '/r.jpg', 'ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.submit_workshop_receipt('$$ || :'b1_id' || $$', 'paypal', 'ffffffff-0000-0000-0000-000000000002/$$ || :'b1_id' || $$/r.jpg')$$, 'طريقة دفع غير معروفة');
select t.denied($$select public.submit_workshop_receipt('$$ || :'b1_id' || $$', 'instapay', 'ffffffff-0000-0000-0000-000000000002/x/r.jpg')$$, 'مسار خارج مجلد الحجز');
select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.denied($$select public.submit_workshop_receipt('$$ || :'b1_id' || $$', 'instapay', 'ffffffff-0000-0000-0000-000000000002/$$ || :'b1_id' || $$/r.jpg')$$, 'ولي أمر آخر لا يسلّم إيصال غيره');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.submit_workshop_receipt(:'b1_id', 'instapay', 'ffffffff-0000-0000-0000-000000000002/' || :'b1_id' || '/r.jpg');
select t.ok((select status from public.my_workshop_bookings() where booking_id = :'b1_id') = 'awaiting_verification', 'الإيصال ينقل الحجز لبانتظار التأكيد');
select t.denied($$select public.cancel_workshop_booking('$$ || :'b1_id' || $$')$$, 'بعد الدفع لا يلغي ولي الأمر بنفسه');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = 'ffffffff-0000-0000-0000-000000000001' and link = '/admin/offerings') >= 1, 'إشعار للإدارة بإيصال جديد');

-- ٦) قرار الإدارة
select t.as_user('ffffffff-0000-0000-0000-000000000004');
select t.denied($$select public.admin_decide_workshop_booking('$$ || :'b1_id' || $$', true, null)$$, 'مشرف بلا صلاحية لا يؤكد');
select t.denied($$select * from public.admin_workshop_bookings()$$, 'مشرف بلا صلاحية لا يقرأ الحجوزات');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select receipt_path is not null from public.admin_workshop_bookings() where booking_id = :'b1_id'), 'الإدارة ترى مسار الإيصال بانتظار التأكيد');
select public.admin_decide_workshop_booking(:'b1_id', false, 'الإيصال غير واضح');
select t.ok((select status from public.admin_workshop_bookings() where booking_id = :'b1_id') = 'pending_payment', 'الرفض يعيد الحجز لبانتظار الدفع بمهلة جديدة');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select public.submit_workshop_receipt(:'b1_id', 'vodafone_cash', 'ffffffff-0000-0000-0000-000000000002/' || :'b1_id' || '/r.jpg');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select public.admin_decide_workshop_booking(:'b1_id', true, null);
select t.ok((select status from public.admin_workshop_bookings() where booking_id = :'b1_id') = 'confirmed', 'التأكيد');
select t.denied($$select public.admin_decide_workshop_booking('$$ || :'b1_id' || $$', true, null)$$, 'لا قرار ثانٍ على حجز مؤكد');
select t.ok((select count(*) from public.audit_logs where entity = 'workshop_bookings' and action in ('approve', 'reject')) = 2, 'القرارات تُسجَّل');

-- ٧) إلغاء ولي الأمر قبل الدفع يُرجع المقعد
select t.as_user('ffffffff-0000-0000-0000-000000000005');
select public.cancel_workshop_booking(:'b3_id');
select t.as_anon();
select t.ok((select seats_left from public.public_workshop_sessions() where id = :'s1_id') = 1, 'الإلغاء قبل الدفع يُرجع المقعد');

-- ٨) موعد مجاني يتأكد فورًا
select t.as_user('ffffffff-0000-0000-0000-000000000003');
select public.book_workshop(:'sfree_id') as id \gset bfree_
select t.ok((select status from public.my_workshop_bookings() where booking_id = :'bfree_id') = 'confirmed', 'الحجز المجاني يتأكد فورًا');

-- ٩) تعديل الموعد
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.admin_update_workshop_session('$$ || :'s1_id' || $$', now() + interval '5 days', 90, 0, 200, 'ffffffff-0000-0000-0000-000000000001'::uuid, null, null)$$, 'السعة صفر مرفوضة');
select public.admin_update_workshop_session(:'s1_id', now() + interval '5 days', 90, 1, 250, 'ffffffff-0000-0000-0000-000000000004'::uuid, null, null);
select t.ok((select host_name from public.admin_workshop_sessions() where id = :'s1_id') = 'مشرف الجودة', 'تعديل القائم على الورشة');
select t.as_user('ffffffff-0000-0000-0000-000000000005');
select public.book_workshop(:'sfree_id') as id \gset bfree2_
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.denied($$select public.admin_update_workshop_session('$$ || :'sfree_id' || $$', now() + interval '7 days', 60, 1, 0, 'ffffffff-0000-0000-0000-000000000004'::uuid, null, null)$$, 'لا تُخفَّض السعة دون المحجوز');

-- ١٠) إلغاء الموعد يلغي حجوزاته ويُخطر أصحابها
select public.admin_cancel_workshop_session(:'sfree_id', 'ظرف طارئ');
select t.ok((select count(*) from public.admin_workshop_bookings() where session_id = :'sfree_id' and status = 'cancelled') = 2, 'إلغاء الموعد يلغي كل حجوزاته');
select t.as_anon();
select t.ok((select count(*) from public.public_workshop_sessions() where id = :'sfree_id') = 0, 'الموعد الملغى يختفي من العرض العام');
select t.as_service();
select t.ok((select count(*) from public.notifications where recipient_id = 'ffffffff-0000-0000-0000-000000000005' and message like '%ظرف طارئ%') >= 1, 'أصحاب الحجوزات يُخطرون بالإلغاء');
select t.as_user('ffffffff-0000-0000-0000-000000000003');
select t.denied($$select public.book_workshop('$$ || :'sfree_id' || $$')$$, 'لا حجز على موعد ملغى');

-- ١١) لا قراءة مباشرة للجدولين
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.workshop_bookings) = 0, 'ولي الأمر لا يقرأ جدول الحجوزات مباشرة');
