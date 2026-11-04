-- يختبر إدارة المحتوى: دالة إعدادات المحتوى، الأسئلة الشائعة (بذرة وعرض عام)، الإعلانات (نافذة زمنية، موقوف افتراضيًا، عدّ النقرة).
\set ON_ERROR_STOP on

insert into auth.users (id, email) values
  ('ffffffff-0000-0000-0000-000000000001', 'boss@example.test'),
  ('ffffffff-0000-0000-0000-000000000002', 'g1@example.test'),
  ('ffffffff-0000-0000-0000-000000000004', 'sup@example.test');
update public.user_profiles set role = 'super_admin' where id = 'ffffffff-0000-0000-0000-000000000001';
update public.user_profiles set role = 'general_supervisor' where id = 'ffffffff-0000-0000-0000-000000000004';

-- ١) دالة إعدادات المحتوى
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$select public.admin_set_content_setting('site.sections', '{"home.journey": false}'::jsonb)$$, 'ولي الأمر لا يكتب إعدادات المحتوى');
select t.as_anon();
select t.denied($$select public.admin_set_content_setting('site.sections', '{}'::jsonb)$$, 'الزائر لا يكتب إعدادات المحتوى');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select public.admin_set_content_setting('site.sections', '{"home.journey": false}'::jsonb);
select t.ok((select (value ->> 'home.journey') = 'false' from public.site_settings where key = 'site.sections'), 'المدير يحفظ إعداد قسم');
select t.ok((select is_public from public.site_settings where key = 'site.sections'), 'إعداد المحتوى عام');
select t.ok((select count(*) from public.audit_logs where entity = 'site_settings' and entity_id = 'site.sections') = 1, 'الحفظ في سجل القرارات');
select t.denied($$select public.admin_set_content_setting('contact.whatsapp', '{"x": 1}'::jsonb)$$, 'مفتاح خارج القائمة البيضاء مرفوض');
select t.denied($$select public.admin_set_content_setting('site.images', '[1]'::jsonb)$$, 'القيمة يجب أن تكون كائنًا');
select public.admin_set_content_setting('site.sections', '{"home.journey": true}'::jsonb);
select t.ok((select (value ->> 'home.journey') = 'true' from public.site_settings where key = 'site.sections'), 'التحديث يستبدل القيمة');
select t.as_anon();
select t.ok((select count(*) from public.site_settings where key = 'site.sections') = 1, 'الزائر يقرأ إعداد الأقسام');

-- ٢) الأسئلة الشائعة
select t.as_service();
select t.ok((select count(*) from public.faq_items) = 10, 'بذرة 10 أسئلة من الصفحة الحالية');
select t.ok((select count(*) from public.faq_items where is_published) = 10, 'كلها منشورة كما هي الآن');
select t.ok((select count(*) from public.faq_items where cardinality(points) >= 1) = 2, 'سؤالان فقط لهما نقاط (التأجيل والأمان)');
update public.faq_items set is_published = false where slug = 'q-support';
select t.as_anon();
select t.ok((select count(*) from public.faq_items) = 9, 'الزائر لا يرى المخفي');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.denied($$insert into public.faq_items (slug, category, question, answer) values ('q-test', 'general', 'سؤال اختبار؟', 'جواب اختبار')$$, 'ولي الأمر لا يضيف أسئلة');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select count(*) from public.faq_items) = 10, 'الإدارة ترى المخفي');
insert into public.faq_items (slug, category, question, answer) values ('q-test', 'general', 'سؤال اختبار؟', 'جواب اختبار');
select t.denied($$insert into public.faq_items (slug, category, question, answer) values ('q-bad', 'unknown', 'سؤال اختبار؟', 'جواب اختبار')$$, 'تصنيف غير معروف مرفوض');
select t.denied($$insert into public.faq_items (slug, category, question, answer) values ('Bad Slug', 'general', 'سؤال اختبار؟', 'جواب اختبار')$$, 'معرّف غير صالح مرفوض');
update public.faq_items set is_published = true where slug = 'q-support';
select t.ok((select count(*) from public.audit_logs where entity = 'faq_items' and action = 'update') >= 1, 'تغيير النشر يُسجَّل');
delete from public.faq_items where slug = 'q-test';
select t.ok(not exists (select 1 from public.faq_items where slug = 'q-test'), 'الإدارة تحذف');

-- ٣) الإعلانات
insert into public.ads (title, image_url, link_url, placements, is_active) values
  ('إعلان تجريبي شغّال', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a1.jpg', 'https://example.test/offer', array['home:mid','pricing:mid'], false);
select t.ok((select is_active = false from public.ads where title = 'إعلان تجريبي شغّال'), 'الإعلان يُنشأ موقوفًا');
select t.denied($$insert into public.ads (title, image_url, placements, is_active) values ('مفعّل عند الإنشاء', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a2.jpg', array['home:mid'], true)$$, 'لا إنشاء مفعَّل مباشرة');
select t.denied($$insert into public.ads (title, image_url, placements) values ('صورة خارجية', 'https://evil.example/a.jpg', array['home:mid'])$$, 'الصورة لا تكون من خارج سحابتنا');
select t.denied($$insert into public.ads (title, image_url, link_url, placements) values ('رابط خطر', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', 'javascript:alert(1)', array['home:mid'])$$, 'رابط javascript مرفوض');
select t.denied($$insert into public.ads (title, image_url, link_url, placements) values ('رابط http', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', 'http://example.test', array['home:mid'])$$, 'http غير مشفَّر مرفوض');
select t.denied($$insert into public.ads (title, image_url, link_url, placements) values ('رابط مفتوح', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', '//evil.example/x', array['home:mid'])$$, 'رابط بروتوكول نسبي مرفوض');
select t.denied($$insert into public.ads (title, image_url, placements) values ('خانة سيئة', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', array['home:top'])$$, 'موضع قديم (أعلى الصفحة) لم يعد مقبولًا');
select t.denied($$insert into public.ads (title, image_url, placements) values ('بلا خانات', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', array[]::text[])$$, 'خانة واحدة على الأقل');
select t.denied($$insert into public.ads (title, image_url, placements, starts_at, ends_at) values ('نافذة معكوسة', 'https://res.cloudinary.com/demo/image/upload/v1/raed/ads/a3.jpg', array['home:mid'], now() + interval '2 days', now() + interval '1 day')$$, 'النهاية بعد البداية');

select t.as_anon();
select t.ok((select count(*) from public.ads) = 0, 'الزائر لا يرى الموقوف');

select t.as_user('ffffffff-0000-0000-0000-000000000001');
select set_config('test.ad', (select id::text from public.ads where title = 'إعلان تجريبي شغّال'), false);
select t.as_anon();
select t.ok(public.register_ad_click(current_setting('test.ad')::uuid) is null, 'لا تحويل لإعلان موقوف');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select click_count = 0 from public.ads where title = 'إعلان تجريبي شغّال'), 'ولا عدّ للموقوف');
update public.ads set is_active = true where title = 'إعلان تجريبي شغّال';
select t.ok((select count(*) from public.audit_logs where entity = 'ads' and action = 'update') >= 1, 'تفعيل الإعلان يُسجَّل');
select t.as_anon();
select t.ok((select count(*) from public.ads) = 1, 'المفعَّل يظهر للزائر');
select t.ok(public.register_ad_click(current_setting('test.ad')::uuid, 'home:mid') = 'https://example.test/offer', 'الشغّال يعيد الرابط من القاعدة');
select public.register_ad_view(current_setting('test.ad')::uuid, 'home:mid');
select public.register_ad_view(current_setting('test.ad')::uuid, 'home:mid');
select public.register_ad_view(current_setting('test.ad')::uuid, 'pricing:mid');
select public.register_ad_view(current_setting('test.ad')::uuid, 'faq:mid');
select public.register_ad_view(current_setting('test.ad')::uuid, 'drop table;');
select public.register_ad_view(null, 'home:mid');
select public.register_ad_view(gen_random_uuid(), 'home:mid');
select public.register_ad_click(current_setting('test.ad')::uuid, 'faq:mid');
select public.register_ad_click(current_setting('test.ad')::uuid);
select t.ok((select count(*) from public.ad_stats_daily) = 0, 'الزائر لا يقرأ الإحصاءات');
select t.denied($$insert into public.ad_stats_daily (ad_id, day, placement, impressions) values (gen_random_uuid(), current_date, 'home:mid', 5)$$, 'الزائر لا يكتب إحصاءات مباشرة');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
select t.ok((select click_count = 3 from public.ads where title = 'إعلان تجريبي شغّال'), 'النقرات معدودة (الخانة المجهولة تُحسب أيضًا)');
select t.ok((select impressions = 2 and clicks = 1 from public.ad_stats_daily where placement = 'home:mid'), 'الرئيسية: ظهوران ونقرة');
select t.ok((select impressions = 1 and clicks = 0 from public.ad_stats_daily where placement = 'pricing:mid'), 'الباقات: ظهور واحد');
select t.ok(not exists (select 1 from public.ad_stats_daily where placement in ('faq:mid', 'drop table;')), 'خانة ليست للإعلان لا تُسجَّل ظهورًا');
select t.ok((select clicks = 2 from public.ad_stats_daily where placement = 'other'), 'نقرة بخانة غير مسموحة أو بدونها تُجمع تحت other');
select t.ok((select count(*) from public.ad_stats_daily) = 3, 'ثلاثة صفوف فقط (home وpricing وother)');
-- نافذة زمنية
update public.ads set starts_at = now() + interval '1 day' where title = 'إعلان تجريبي شغّال';
select t.as_anon();
select t.ok((select count(*) from public.ads) = 0, 'مجدول للمستقبل = غير ظاهر');
select t.ok(public.register_ad_click(current_setting('test.ad')::uuid) is null, 'ولا يحوّل قبل بدايته');
select t.as_user('ffffffff-0000-0000-0000-000000000001');
update public.ads set starts_at = null, ends_at = now() - interval '1 minute' where title = 'إعلان تجريبي شغّال';
select t.as_anon();
select t.ok((select count(*) from public.ads) = 0, 'منتهٍ = غير ظاهر');
select t.ok(public.register_ad_click(current_setting('test.ad')::uuid) is null, 'ولا يحوّل بعد نهايته');
select t.as_user('ffffffff-0000-0000-0000-000000000002');
select t.ok((select count(*) from public.ads) = 0, 'ولي الأمر لا يرى المنتهي');
select t.ok((select count(*) from public.ad_stats_daily) = 0, 'ولي الأمر لا يقرأ الإحصاءات');
delete from public.ads;
select t.as_service();
select t.ok((select count(*) from public.ad_stats_daily) = 3, 'ولي الأمر لا يحذف الإعلانات فلا تُحذف إحصاءاتها');
select t.ok((select count(*) from public.ads) = 1, 'ولي الأمر لا يحذف الإعلانات (الحذف لا يطال أي صف)');
