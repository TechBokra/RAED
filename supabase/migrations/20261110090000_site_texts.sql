-- ═══════════════════════════════════════════════════════════════
-- نصوص صفحات الموقع المُدارة بالملفات (تجاوز النص الافتراضي المكتوب في الكود)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: نصوص الصفحات العامة (الرئيسية وترويسات الصفحات والوثائق القانونية) كانت ثابتة في الكود. صار لكل نص «موضع» بمفتاح،
--   ويُنزَّل كاملًا للمراجعة اللغوية أو القانونية ويُعاد رفعه من «التغذية بالملفات». هذا الجدول يحفظ النص المعدَّل لكل موضع
--   وهل هو منشور؛ الموضع بلا صف أو بصف غير منشور يعرض نصه الافتراضي من الكود. وجدول النسخ يحفظ كل تغيير (من وماذا ومتى)
--   ليمكن الرجوع إلى أي نص سابق، خصوصًا الوثائق القانونية.
-- الأثر: جدولان جديدان. الزائر يقرأ المنشور فقط؛ مدير المحتوى (canManageContent) يقرأ ويكتب الكل؛ لا حذف. لا يتغير شيء في بيانات الأسر.
-- الرجوع: drop table public.site_text_versions; drop function public.site_texts_audit(); drop table public.site_texts;
-- التحقق: supabase/tests/site_texts.test.sql
-- ═══════════════════════════════════════════════════════════════

create table public.site_texts (
  key        text primary key check (key ~ '^[a-z0-9][a-z0-9.-]{1,118}$'),
  value      text not null check (char_length(btrim(value)) between 1 and 8000),
  is_active  boolean not null default false,
  updated_by uuid references public.user_profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);
create index site_texts_updated_by_idx on public.site_texts (updated_by);

create table public.site_text_versions (
  id         bigint generated always as identity primary key,
  key        text not null,
  value      text not null,
  is_active  boolean not null,
  changed_by uuid references public.user_profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);
create index site_text_versions_key_idx on public.site_text_versions (key, changed_at desc);
create index site_text_versions_changed_by_idx on public.site_text_versions (changed_by);

alter table public.site_texts enable row level security;
alter table public.site_text_versions enable row level security;

-- الزائر والمسجَّل يقرآن المنشور فقط؛ المسودة لا تظهر لهما.
create policy site_texts_select_public on public.site_texts
  for select to anon, authenticated using (is_active);
create policy site_texts_select_admin on public.site_texts
  for select to authenticated using (public.has_permission('canManageContent'));
create policy site_texts_insert on public.site_texts
  for insert to authenticated with check (public.has_permission('canManageContent'));
create policy site_texts_update on public.site_texts
  for update to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

create policy site_text_versions_select on public.site_text_versions
  for select to authenticated using (public.has_permission('canManageContent'));

-- كل إضافة أو تغيير في النص أو حالة النشر يُسجَّل نسخةً (بلا سياسة إدراج للمستخدم: يكتبها المشغّل وحده).
create or replace function public.site_texts_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.value is distinct from old.value or new.is_active is distinct from old.is_active then
    insert into public.site_text_versions (key, value, is_active, changed_by)
      values (new.key, new.value, new.is_active, auth.uid());
  end if;
  return new;
end;
$$;
revoke execute on function public.site_texts_audit() from public, anon, authenticated;

create trigger site_texts_audit_trg after insert or update on public.site_texts
  for each row execute function public.site_texts_audit();
