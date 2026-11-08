-- ═══════════════════════════════════════════════════════════════
-- تحصين وتنظيف بعد بناء رحلة الأسبوع (مراجعة الكود 8 نوفمبر)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: معالجة ما رصده مرصد Supabase (advisors) في كائنات هذه المرحلة وما يلامسها، دون تغيير سلوك:
--   ١) تثبيت search_path لثلاث دوال بلا ذلك (cairo_week_start وacts_as_guardian_role وsessions_reset_reminder): كلها تستعمل المدمج فقط.
--   ٢) فهارس تغطي المفاتيح الأجنبية في daily_activities وengagement_items وseasons (حذف جلسة منهج أو مستخدم يمسحها بلا فهرسة).
--   ٣) تقسيم سياسة «for all» في engagement_items وguide_phrases وseasons إلى إدراج/تعديل/حذف: سياسة SELECT واحدة لكل جدول بدل
--      سياستين متداخلتين تُقيَّمان في كل قراءة. الصلاحيات نفسها حرفيًا.
-- الأثر: لا تغيير في السلوك ولا في الصلاحيات (اختبارات weekly_path وseasons تغطيانها). الفهارس صغيرة.
-- الرجوع: drop index للفهارس الأربعة؛ alter function ... reset search_path؛ أعد سياسات *_write من 20261108030000/20261108060000.
-- التحقق: supabase/tests/engagement_hardening.test.sql
-- ═══════════════════════════════════════════════════════════════

alter function public.cairo_week_start(date) set search_path = public, pg_temp;
alter function public.acts_as_guardian_role(public.user_role, date) set search_path = public, pg_temp;
alter function public.sessions_reset_reminder() set search_path = public, pg_temp;

create index if not exists daily_activities_program_session_idx on public.daily_activities (program_session_id);
create index if not exists engagement_items_program_session_idx on public.engagement_items (program_session_id);
create index if not exists engagement_items_created_by_idx on public.engagement_items (created_by);
create index if not exists seasons_created_by_idx on public.seasons (created_by);

do $$
declare
  t text;
begin
  foreach t in array array['engagement_items', 'guide_phrases', 'seasons'] loop
    execute format('drop policy %I on public.%I', t || '_write', t);
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.has_permission(''canManageContent''))',
      t || '_insert', t);
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.has_permission(''canManageContent'')) with check (public.has_permission(''canManageContent''))',
      t || '_update', t);
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.has_permission(''canManageContent''))',
      t || '_delete', t);
  end loop;
end $$;
