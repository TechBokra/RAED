-- ═══════════════════════════════════════════════════════════════
-- التغذية بالملفات: سجل رفع ملفات المحتوى (معاينة ثم تطبيق)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: المحتوى كبير ومتشعب، فيُضاف ويُعدَّل برفع ملف Excel/CSV بدل الشاشات واحدة واحدة. الرفع يُحلَّل ويُعرض في معاينة
--   (كم يُضاف وكم يتعدّل وكم يُرفض لكل نوع) ولا يُطبَّق إلا بتأكيد صريح. هذا الجدول يحفظ الدفعة بين الخطوتين ويبقى سجلًا
--   لمن رفع ماذا ومتى وماذا كانت النتيجة.
-- الأثر: جدول content_imports (يقرأ ويكتب canManageContent فقط؛ لا وصول لأي دور آخر)، ودالة admin_assigned_challenge_ids
--   التي تخبر المعاينة أي التحديات سبق إسنادها لأطفال (نصها لا يُعدَّل). لا يتغير شيء في بيانات الأسر.
--   حمولة الدفعة (payload) تُفرَّغ بعد التطبيق ويبقى الملخص والنتيجة.
-- الرجوع: drop function public.admin_assigned_challenge_ids(uuid[]); drop table public.content_imports;
-- التحقق: supabase/tests/content_imports.test.sql
-- ═══════════════════════════════════════════════════════════════

create table public.content_imports (
  id         uuid primary key default gen_random_uuid(),
  created_by uuid references public.user_profiles (id) on delete set null,
  file_name  text not null check (char_length(file_name) between 1 and 200),
  status     text not null default 'previewed' check (status in ('previewed', 'applied', 'failed')),
  -- الصفوف الخام المقروءة من الملف لكل ورقة (تُفرَّغ بعد التطبيق)
  payload    jsonb not null default '{}'::jsonb,
  -- ملخص المعاينة: لكل نوع الإجماليات والتغييرات والمرفوضات
  summary    jsonb not null default '{}'::jsonb,
  -- نتيجة التطبيق لكل نوع
  result     jsonb,
  created_at timestamptz not null default now(),
  applied_at timestamptz,
  check (status <> 'applied' or applied_at is not null)
);

create index content_imports_created_idx on public.content_imports (created_at desc);
create index content_imports_created_by_idx on public.content_imports (created_by);

alter table public.content_imports enable row level security;

create policy content_imports_select on public.content_imports
  for select to authenticated using (public.has_permission('canManageContent'));
create policy content_imports_insert on public.content_imports
  for insert to authenticated
  with check (public.has_permission('canManageContent') and created_by = auth.uid());
create policy content_imports_update on public.content_imports
  for update to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));
-- تنظيف المعاينات القديمة غير المطبَّقة فقط؛ ما طُبِّق يبقى سجلًا.
create policy content_imports_delete on public.content_imports
  for delete to authenticated
  using (public.has_permission('canManageContent') and status = 'previewed');

-- أي من هذه التحديات سبق إسناده لطفل؟ (نصه وخياراته لا تتغير؛ حارس القاعدة يرفض ذلك أيضًا)
create or replace function public.admin_assigned_challenge_ids(p_ids uuid[])
returns setof uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  return query
    select distinct a.item_id from public.challenge_assignments a where a.item_id = any (p_ids);
end;
$$;
revoke execute on function public.admin_assigned_challenge_ids(uuid[]) from public, anon;
grant execute on function public.admin_assigned_challenge_ids(uuid[]) to authenticated;
