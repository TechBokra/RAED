-- اختبارات: نصوص الصفحات — الزائر يقرأ المنشور فقط، ومدير المحتوى يكتب، وكل تغيير يُسجَّل نسخة.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}'),
  ('00000000-0000-0000-0000-0000000f0005', 'other@example.test', '{}');
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']),
  ('00000000-0000-0000-0000-00000000b0b2', 'مالية', array['canViewReports']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b2'
  where id = '00000000-0000-0000-0000-0000000f0005';

-- ── مدير المحتوى يكتب (مسار upsert الذي يستعمله التطبيق) ─────────
select t.as_user('00000000-0000-0000-0000-0000000f0004');
insert into public.site_texts (key, value, is_active, updated_by) values
  ('home.hero.title', 'عنوان معدَّل منشور', true, '00000000-0000-0000-0000-0000000f0004'),
  ('legal.privacy.title', 'عنوان قانوني مسودة', false, '00000000-0000-0000-0000-0000000f0004');
do $$
begin
  perform t.ok((select count(*) from public.site_texts) = 2, 'مدير المحتوى يرى المنشور والمسودة');
  perform t.ok((select count(*) from public.site_text_versions) = 2, 'كل إدراج يُسجَّل نسخة');
end $$;
insert into public.site_texts (key, value, is_active, updated_by)
  values ('home.hero.title', 'عنوان معدَّل ثانيةً', true, '00000000-0000-0000-0000-0000000f0004')
  on conflict (key) do update set value = excluded.value, is_active = excluded.is_active;
insert into public.site_texts (key, value, is_active)
  values ('home.hero.title', 'عنوان معدَّل ثانيةً', true)
  on conflict (key) do update set value = excluded.value, is_active = excluded.is_active;
do $$
begin
  perform t.ok((select value from public.site_texts where key = 'home.hero.title') = 'عنوان معدَّل ثانيةً', 'upsert يعدّل النص');
  perform t.ok((select count(*) from public.site_text_versions where key = 'home.hero.title') = 2,
               'تغيير النص يُسجَّل نسخة، وإعادة الحفظ بلا تغيير لا تضيف نسخة');
  perform t.ok((select changed_by from public.site_text_versions where key = 'home.hero.title' order by id desc limit 1)
               = '00000000-0000-0000-0000-0000000f0004', 'النسخة تحمل من غيّر');
end $$;
delete from public.site_texts where key = 'home.hero.title';
do $$
begin
  perform t.ok((select count(*) from public.site_texts where key = 'home.hero.title') = 1, 'لا حذف لنص (لا سياسة حذف)');
end $$;
select t.denied($q$ insert into public.site_texts (key, value) values ('Bad Key!', 'x') $q$, 'مفتاح غير صالح مرفوض');
select t.denied($q$ insert into public.site_texts (key, value) values ('home.hero.lead', '   ') $q$, 'نص فارغ مرفوض');
select t.denied($q$ insert into public.site_text_versions (key, value, is_active) values ('x.y', 'z', true) $q$, 'لا إدراج مباشر في سجل النسخ');

-- ── إداري بلا صلاحية المحتوى ───────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0005');
do $$
begin
  perform t.ok((select count(*) from public.site_texts) = 1, 'إداري بلا صلاحية يرى المنشور فقط');
  perform t.ok((select count(*) from public.site_text_versions) = 0, 'ولا يرى سجل النسخ');
end $$;
select t.denied($q$ insert into public.site_texts (key, value, is_active) values ('home.cta.title', 'ممنوع', true) $q$, 'إداري بلا صلاحية لا يكتب نصًا');
update public.site_texts set value = 'اختراق' where key = 'home.hero.title';
do $$
begin
  perform t.ok((select value from public.site_texts where key = 'home.hero.title') = 'عنوان معدَّل ثانيةً', 'تحديث بلا صلاحية لا يغيّر شيئًا');
end $$;

-- ── ولي الأمر والزائر: المنشور فقط ────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0001');
do $$
begin
  perform t.ok((select count(*) from public.site_texts) = 1 and (select key from public.site_texts) = 'home.hero.title',
               'ولي الأمر يرى المنشور فقط (المسودة القانونية مخفية)');
end $$;
select t.as_anon();
do $$
begin
  perform t.ok((select count(*) from public.site_texts) = 1, 'الزائر يقرأ المنشور فقط');
  perform t.ok((select count(*) from public.site_text_versions) = 0, 'الزائر لا يرى النسخ');
end $$;
select t.denied($q$ insert into public.site_texts (key, value, is_active) values ('home.cta.title', 'ممنوع', true) $q$, 'الزائر لا يكتب نصًا');
select t.denied($q$ select public.site_texts_audit() $q$, 'دالة التسجيل مغلقة');

select t.as_service();
do $$ begin raise notice '✅ site_texts: كل الاختبارات نجحت'; end $$;
