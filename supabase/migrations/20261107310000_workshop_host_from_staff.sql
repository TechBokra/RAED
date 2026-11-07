-- ═══════════════════════════════════════════════════════════════
-- الغرض: القائم على الورشة يكون من فريق الإدارة والمشرفين فقط (قرار المالك 7 نوفمبر)، والضيف يبقى نصًا حرًّا.
-- الفكرة:
--   • workshop_sessions.host_id يشير إلى حساب إداري/مشرف نشط؛ host_name يبقى نسخة اسم تُحدَّث من الملف عند كل حفظ.
--   • دالتا الإضافة والتعديل تستقبلان host_id بدل نص حر وترفضان من ليس إداريًا أو مشرفًا نشطًا.
--   • الاسم المعروض يُقرأ حيًّا من ملف القائم (فإن تغيّر اسمه ظهر الجديد)، وعند حذف حسابه يبقى الاسم المحفوظ.
--   • admin_workshop_hosts(): قائمة من يصلح للاختيار (لصلاحية إدارة المحتوى).
-- الأثر: عمود جديد؛ استبدال دالتين بتوقيع جديد وإضافة host_id لقراءة الإدارة؛ لا مواعيد قائمة بنص حر يلزم ترحيلها (الميزة جديدة).
-- الرجوع: أعد الدالتين من 20261107300000_workshop_sessions.sql، ثم
--   drop function public.admin_workshop_hosts(); alter table public.workshop_sessions drop column host_id;
-- التحقق: supabase/tests/workshop_sessions.test.sql
-- ═══════════════════════════════════════════════════════════════

alter table public.workshop_sessions
  add column host_id uuid references public.user_profiles (id) on delete set null;

-- ── من يصلح قائمًا على الورشة ───────────────────────────────────
create or replace function public.admin_workshop_hosts()
returns table (id uuid, full_name text, role text)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى' using errcode = '42501';
  end if;
  return query
    select p.id, p.full_name, p.role::text
      from public.user_profiles p
     where p.role in ('super_admin', 'general_supervisor')
       and p.archived_at is null and p.suspended_at is null
       and char_length(btrim(p.full_name)) >= 2
     order by (p.role = 'super_admin') desc, p.full_name;
end;
$$;
revoke execute on function public.admin_workshop_hosts() from public, anon;
grant execute on function public.admin_workshop_hosts() to authenticated;

-- اسم القائم بعد التحقق من أنه إداري/مشرف نشط (يرفع خطأ عربيًا وإلا).
create or replace function public.workshop_host_name(p_host uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  n text;
begin
  select btrim(p.full_name) into n
    from public.user_profiles p
   where p.id = p_host and p.role in ('super_admin', 'general_supervisor')
     and p.archived_at is null and p.suspended_at is null;
  if n is null or char_length(n) < 2 then
    raise exception 'القائم على الورشة يجب أن يكون من فريق الإدارة أو المشرفين' using errcode = '23514';
  end if;
  return n;
end;
$$;
revoke execute on function public.workshop_host_name(uuid) from public, anon, authenticated;

-- ── الإضافة والتعديل بتوقيع جديد ────────────────────────────────
drop function public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text);
drop function public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text);

create or replace function public.admin_add_workshop_session(
  p_offering uuid, p_starts_at timestamptz, p_duration integer, p_capacity integer, p_price numeric,
  p_host_id uuid, p_guest text, p_guest_bio text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  sid uuid;
  host text;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى' using errcode = '42501';
  end if;
  if not exists (select 1 from public.offerings where id = p_offering) then
    raise exception 'العرض غير موجود' using errcode = '23514';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'الموعد يجب أن يكون في المستقبل' using errcode = '23514';
  end if;
  host := public.workshop_host_name(p_host_id);
  insert into public.workshop_sessions
    (offering_id, starts_at, duration_minutes, capacity, price_egp, host_id, host_name, guest_name, guest_bio, created_by)
  values (p_offering, p_starts_at, p_duration, p_capacity, coalesce(p_price, 0), p_host_id, host,
          nullif(btrim(coalesce(p_guest, '')), ''), nullif(btrim(coalesce(p_guest_bio, '')), ''), auth.uid())
  returning id into sid;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'create', 'workshop_sessions', sid::text,
          jsonb_build_object('offering', p_offering, 'starts_at', p_starts_at, 'capacity', p_capacity, 'host', p_host_id));
  return sid;
end;
$$;
revoke execute on function public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, uuid, text, text) from public, anon;
grant execute on function public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, uuid, text, text) to authenticated;

create or replace function public.admin_update_workshop_session(
  p_id uuid, p_starts_at timestamptz, p_duration integer, p_capacity integer, p_price numeric,
  p_host_id uuid, p_guest text, p_guest_bio text
) returns void language plpgsql security definer set search_path = public as $$
declare
  s record;
  taken integer;
  host text;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى' using errcode = '42501';
  end if;
  select * into s from public.workshop_sessions where id = p_id for update;
  if not found or s.status <> 'scheduled' then
    raise exception 'الموعد غير موجود أو أُلغي' using errcode = '23514';
  end if;
  if p_starts_at is null or p_starts_at <= now() then
    raise exception 'الموعد يجب أن يكون في المستقبل' using errcode = '23514';
  end if;
  taken := public.workshop_seats_taken(p_id);
  if p_capacity < taken then
    raise exception 'السعة لا تقل عن المقاعد المحجوزة (%)', taken using errcode = '23514';
  end if;
  host := public.workshop_host_name(p_host_id);

  update public.workshop_sessions
     set starts_at = p_starts_at, duration_minutes = p_duration, capacity = p_capacity,
         price_egp = coalesce(p_price, 0), host_id = p_host_id, host_name = host,
         guest_name = nullif(btrim(coalesce(p_guest, '')), ''),
         guest_bio = nullif(btrim(coalesce(p_guest_bio, '')), ''), updated_at = now()
   where id = p_id;

  if p_starts_at is distinct from s.starts_at then
    insert into public.notifications (recipient_id, title, message, link)
    select distinct b.guardian_id, 'تغيّر موعد ورشة',
           'عُدّل موعد ورشة حجزت فيها. راجع حجوزاتك.', '/account'
      from public.workshop_bookings b
     where b.session_id = p_id and b.status <> 'cancelled';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'workshop_sessions', p_id::text,
          jsonb_build_object('starts_at', p_starts_at, 'capacity', p_capacity, 'price', coalesce(p_price, 0), 'host', p_host_id));
end;
$$;
revoke execute on function public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, uuid, text, text) from public, anon;
grant execute on function public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, uuid, text, text) to authenticated;

-- ── الاسم المعروض حيًّا من ملف القائم (والمحفوظ عند حذف حسابه) ───────
create or replace function public.public_workshop_sessions()
returns table (
  id uuid, offering_id uuid, starts_at timestamptz, duration_minutes integer,
  capacity integer, seats_left integer, price_egp numeric,
  host_name text, guest_name text, guest_bio text
) language sql stable security definer set search_path = public as $$
  select s.id, s.offering_id, s.starts_at, s.duration_minutes, s.capacity,
         greatest(s.capacity - public.workshop_seats_taken(s.id), 0), s.price_egp,
         coalesce(nullif(btrim(h.full_name), ''), s.host_name), s.guest_name, s.guest_bio
    from public.workshop_sessions s
    join public.offerings o on o.id = s.offering_id
    left join public.user_profiles h on h.id = s.host_id
   where s.status = 'scheduled' and s.starts_at > now() and o.status = 'published'
   order by s.starts_at;
$$;

create or replace function public.my_workshop_bookings()
returns table (
  booking_id uuid, status text, amount numeric, hold_expires_at timestamptz,
  payment_method text, created_at timestamptz,
  offering_title text, starts_at timestamptz, duration_minutes integer,
  host_name text, guest_name text, session_status text, child_name text
) language sql stable security definer set search_path = public as $$
  select b.id, b.status, b.amount, b.hold_expires_at, b.payment_method, b.created_at,
         o.title, s.starts_at, s.duration_minutes,
         coalesce(nullif(btrim(h.full_name), ''), s.host_name), s.guest_name, s.status, c.full_name
    from public.workshop_bookings b
    join public.workshop_sessions s on s.id = b.session_id
    join public.offerings o on o.id = s.offering_id
    left join public.user_profiles h on h.id = s.host_id
    left join public.child_profiles c on c.id = b.child_id
   where b.guardian_id = auth.uid()
   order by s.starts_at desc, b.created_at desc;
$$;

drop function public.admin_workshop_sessions();
create or replace function public.admin_workshop_sessions()
returns table (
  id uuid, offering_id uuid, starts_at timestamptz, duration_minutes integer, capacity integer,
  seats_taken integer, awaiting_review integer, price_egp numeric,
  host_id uuid, host_name text, guest_name text, guest_bio text, status text, cancelled_reason text
) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null
     or not (public.has_permission('canManageContent') or public.has_permission('canConfirmPayments')) then
    raise exception 'ليست لديك صلاحية' using errcode = '42501';
  end if;
  return query
    select s.id, s.offering_id, s.starts_at, s.duration_minutes, s.capacity,
           public.workshop_seats_taken(s.id),
           (select count(*)::integer from public.workshop_bookings b
             where b.session_id = s.id and b.status = 'awaiting_verification'),
           s.price_egp, s.host_id, coalesce(nullif(btrim(h.full_name), ''), s.host_name),
           s.guest_name, s.guest_bio, s.status, s.cancelled_reason
      from public.workshop_sessions s
      left join public.user_profiles h on h.id = s.host_id
     order by s.starts_at desc;
end;
$$;
revoke execute on function public.admin_workshop_sessions() from public, anon;
grant execute on function public.admin_workshop_sessions() to authenticated;
