-- ═══════════════════════════════════════════════════════════════
-- خريطة البيانات: دالة فحص حي للإدارة
-- ═══════════════════════════════════════════════════════════════
-- الغرض: صفحة «خريطة البيانات» (/admin/data-map) تقرأ أرقام القاعدة الفعلية وتُظهر نقاط الانتباه،
--   بدل أن يُخمّن المالك حال المنصة. كل ما تعيده الدالة قياسٌ حقيقي لحظة الاستدعاء؛ لا أرقام ثابتة.
-- الأمان: security definer لأنها تقرأ كتالوج النظام (pg_*) وأعداد كل الجداول؛ تُرفض بـ 42501 لمن لا يملك
--   canManageSettings، ولا تعيد أي صف بيانات شخصية: أعداد وأحجام وأعمار فقط.
-- الأداء: عدّ دقيق لكل جدول (جداولنا صغيرة). إن تجاوز جدول مئات الآلاف من الصفوف يُستبدل عدّه بتقدير pg_class.
-- الترتيب: بعد 20261104140000.
-- الرجوع: drop function public.admin_data_map_scan();
-- ═══════════════════════════════════════════════════════════════

create or replace function public.admin_data_map_scan()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_db     jsonb;
  v_tables jsonb;
  v_items  jsonb;
begin
  if not public.has_permission('canManageSettings') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'size_bytes',      pg_database_size(current_database()),
    'connections',     (select count(*) from pg_stat_activity where datname = current_database()),
    'max_connections', current_setting('max_connections')::int,
    'tables',          (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                         where n.nspname = 'public' and c.relkind = 'r'),
    'rls_tables',      (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
                         where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity),
    'policies',        (select count(*) from pg_policies where schemaname = 'public'),
    'buckets',         (select count(*) from storage.buckets),
    'objects',         (select count(*) from storage.objects))
    into v_db;

  select coalesce(jsonb_agg(jsonb_build_object('name', t.relname, 'rows', t.n, 'bytes', t.bytes)
                            order by t.bytes desc, t.relname), '[]'::jsonb)
    into v_tables
    from (
      select c.relname, pg_total_relation_size(c.oid) as bytes,
             (xpath('/row/c/text()',
                    query_to_xml(format('select count(*) as c from public.%I', c.relname), false, true, '')))[1]::text::bigint as n
        from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r'
    ) t;

  -- عناصر الانتباه: العدد وعمر الأقدم بالساعات (القرار «تحذير أم معلومة» في التطبيق).
  select jsonb_build_array(
    (select jsonb_build_object('key', 'payments_awaiting', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(updated_at)) / 3600, 0))
       from public.enrollments where status = 'awaiting_verification'),
    (select jsonb_build_object('key', 'enrollments_unassigned', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.enrollments where status = 'active' and instructor_id is null),
    (select jsonb_build_object('key', 'join_requests_open', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.join_requests where status in ('new', 'reviewing')),
    (select jsonb_build_object('key', 'data_requests_open', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.data_requests where status in ('open', 'in_review')),
    (select jsonb_build_object('key', 'intro_sessions_new', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.intro_sessions where status = 'new'),
    (select jsonb_build_object('key', 'offering_interests_new', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.offering_interests where status = 'new'),
    (select jsonb_build_object('key', 'change_requests_pending', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.session_change_requests where status = 'pending'),
    (select jsonb_build_object('key', 'incidents_open', 'count', count(*),
              'oldest_hours', coalesce(extract(epoch from now() - min(created_at)) / 3600, 0))
       from public.session_incidents where status in ('open', 'in_progress')),
    (select jsonb_build_object('key', 'challenges_draft', 'count', count(*), 'oldest_hours', 0)
       from public.challenge_items where status = 'draft'),
    (select jsonb_build_object('key', 'notifications_stale', 'count', count(*), 'oldest_hours', 0)
       from public.notifications where read_at is not null and read_at < now() - interval '90 days'))
    into v_items;

  return jsonb_build_object(
    'scanned_at', now(),
    'db', v_db,
    'tables', v_tables,
    'items', v_items);
end;
$$;

revoke all on function public.admin_data_map_scan() from public, anon;
grant execute on function public.admin_data_map_scan() to authenticated;
