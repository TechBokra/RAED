-- ═══════════════════════════════════════════════════════════════
-- الغرض: جدولة الورش بمواعيد وسعة، وحجز مقعد بدفع داخل المنصة (قرار المالك 7 نوفمبر: «دفع داخل المنصة مع الحجز»).
-- الفكرة:
--   • workshop_sessions: موعد لورشة منشورة (وقت، مدة، سعة، سعر، القائم على الورشة، ضيف اختياري). الإدارة تكتبه عبر دوال فقط.
--   • workshop_bookings: حجز مقعد لولي أمر (ولابنه اختياريًا). المقعد يُخصم لحظة الحجز (قفل على صف الموعد فلا يتجاوز أحد السعة):
--       - سعر صفر: يتأكد الحجز فورًا. سعر أكبر: «بانتظار الدفع» ويُحجز المقعد 24 ساعة، ثم يعود تلقائيًا إن لم يصل إيصال
--         (لا مهمة مجدولة: العدّ نفسه يتجاهل الحجز المنتهي).
--       - إيصال → «بانتظار التأكيد» (يحجز المقعد) → تأكيد الإدارة (صلاحية تأكيد الدفع) أو إعادته لرفع إيصال أوضح.
--       - ولي الأمر يلغي حجزه قبل الدفع فقط؛ بعد الدفع يُلغى عبر الإدارة (لأن الاسترداد قرار بشري).
--   • القراءة العامة والإدارية عبر دوال SECURITY DEFINER (لا قراءة مباشرة للجدولين) فلا ينكشف إلا ما يلزم.
--   • الإيصالات في حاوية receipts القائمة بمسار `<ولي الأمر>/<الحجز>/…`.
-- الأثر: جدولان ودوال جديدة. لا تغيير في جداول قائمة. لا يظهر شيء للجمهور حتى تضيف الإدارة موعدًا لورشة منشورة.
-- الرجوع: drop function public.public_workshop_sessions(), public.my_workshop_bookings(), public.admin_workshop_sessions(),
--   public.admin_workshop_bookings(), public.book_workshop(uuid, uuid), public.submit_workshop_receipt(uuid, text, text),
--   public.cancel_workshop_booking(uuid), public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text),
--   public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text),
--   public.admin_cancel_workshop_session(uuid, text), public.admin_decide_workshop_booking(uuid, boolean, text),
--   public.admin_cancel_workshop_booking(uuid, text), public.workshop_seats_taken(uuid);
--   drop table public.workshop_bookings, public.workshop_sessions;
-- التحقق: supabase/tests/workshop_sessions.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الجداول ─────────────────────────────────────────────────
create table public.workshop_sessions (
  id uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.offerings (id) on delete cascade,
  starts_at timestamptz not null,
  duration_minutes integer not null default 90 check (duration_minutes between 15 and 480),
  capacity integer not null check (capacity between 1 and 500),
  price_egp numeric(10, 2) not null default 0 check (price_egp >= 0),
  host_name text not null check (char_length(btrim(host_name)) between 2 and 120),
  guest_name text check (guest_name is null or char_length(btrim(guest_name)) between 2 and 120),
  guest_bio text check (guest_bio is null or char_length(guest_bio) <= 500),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  cancelled_reason text,
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workshop_sessions_offering_idx on public.workshop_sessions (offering_id, starts_at);
create index workshop_sessions_upcoming_idx on public.workshop_sessions (starts_at) where status = 'scheduled';

create table public.workshop_bookings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.workshop_sessions (id) on delete cascade,
  guardian_id uuid not null references public.user_profiles (id) on delete cascade,
  child_id uuid references public.child_profiles (id) on delete set null,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'awaiting_verification', 'confirmed', 'cancelled')),
  amount numeric(10, 2) not null check (amount >= 0),
  payment_method text check (payment_method is null or payment_method in ('instapay', 'vodafone_cash')),
  receipt_path text,
  hold_expires_at timestamptz not null default now() + interval '24 hours',
  cancelled_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index workshop_bookings_session_idx on public.workshop_bookings (session_id, status);
create index workshop_bookings_guardian_idx on public.workshop_bookings (guardian_id, created_at desc);
-- حجز قائم واحد لكل (موعد، ولي أمر، ابن). «بلا ابن» يُعدّ قيمة واحدة.
create unique index workshop_bookings_active_uniq on public.workshop_bookings
  (session_id, guardian_id, (coalesce(child_id, '00000000-0000-0000-0000-000000000000'::uuid)))
  where status <> 'cancelled';

alter table public.workshop_sessions enable row level security;
alter table public.workshop_bookings enable row level security;
-- بلا سياسات: لا قراءة ولا كتابة مباشرة لأي دور. كل شيء عبر الدوال أدناه.

-- ── ٢) المقاعد المحجوزة ────────────────────────────────────────
-- يُحتسب الحجز المؤكد وبانتظار التأكيد، و«بانتظار الدفع» ما دامت مهلته سارية.
create or replace function public.workshop_seats_taken(p_session uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer
    from public.workshop_bookings b
   where b.session_id = p_session
     and (b.status in ('awaiting_verification', 'confirmed')
          or (b.status = 'pending_payment' and b.hold_expires_at > now()));
$$;
revoke execute on function public.workshop_seats_taken(uuid) from public, anon, authenticated;

-- ── ٣) القراءة العامة: المواعيد القادمة لورش منشورة ──────────────
create or replace function public.public_workshop_sessions()
returns table (
  id uuid, offering_id uuid, starts_at timestamptz, duration_minutes integer,
  capacity integer, seats_left integer, price_egp numeric,
  host_name text, guest_name text, guest_bio text
) language sql stable security definer set search_path = public as $$
  select s.id, s.offering_id, s.starts_at, s.duration_minutes, s.capacity,
         greatest(s.capacity - public.workshop_seats_taken(s.id), 0), s.price_egp,
         s.host_name, s.guest_name, s.guest_bio
    from public.workshop_sessions s
    join public.offerings o on o.id = s.offering_id
   where s.status = 'scheduled' and s.starts_at > now() and o.status = 'published'
   order by s.starts_at;
$$;
revoke execute on function public.public_workshop_sessions() from public;
grant execute on function public.public_workshop_sessions() to anon, authenticated;

-- ── ٤) الحجز (ولي الأمر) ───────────────────────────────────────
create or replace function public.book_workshop(p_session uuid, p_child uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  s record;
  child_age integer;
  bid uuid;
  st text;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.user_profiles
     where id = me and role = 'guardian' and archived_at is null and suspended_at is null
  ) then
    raise exception 'حجز الورش لأولياء الأمور فقط' using errcode = '42501';
  end if;

  -- القفل على الموعد يسلسل الحجوزات المتزامنة فلا يتجاوز أحد السعة.
  select ws.*, o.status as offering_status, o.age_min, o.age_max, o.title as offering_title
    into s
    from public.workshop_sessions ws
    join public.offerings o on o.id = ws.offering_id
   where ws.id = p_session
     for update of ws;
  if not found or s.status <> 'scheduled' or s.offering_status <> 'published' then
    raise exception 'هذا الموعد غير متاح' using errcode = '23514';
  end if;
  if s.starts_at <= now() then
    raise exception 'انتهى موعد هذه الورشة' using errcode = '23514';
  end if;

  if p_child is not null then
    select extract(year from age(current_date, c.birth_date))::integer into child_age
      from public.child_profiles c
     where c.id = p_child and c.guardian_id = me and c.archived_at is null;
    if not found then
      raise exception 'الابن غير موجود أو ليس لك' using errcode = '42501';
    end if;
    if s.age_min is not null and s.age_max is not null
       and (child_age < s.age_min or child_age > s.age_max) then
      raise exception 'عمر الابن خارج الفئة العمرية لهذه الورشة' using errcode = '23514';
    end if;
  end if;

  if exists (
    select 1 from public.workshop_bookings b
     where b.session_id = p_session and b.guardian_id = me and b.status <> 'cancelled'
       and coalesce(b.child_id, '00000000-0000-0000-0000-000000000000'::uuid)
         = coalesce(p_child, '00000000-0000-0000-0000-000000000000'::uuid)
       and (b.status <> 'pending_payment' or b.hold_expires_at > now())
  ) then
    raise exception 'لديك حجز قائم في هذا الموعد' using errcode = '23514';
  end if;
  -- حجز منتهي المهلة لنفس الشخص: نُلغيه ليُفسح لحجز جديد (الفهرس الفريد يعدّه قائمًا).
  update public.workshop_bookings
     set status = 'cancelled', cancelled_reason = 'انتهت مهلة الدفع', updated_at = now()
   where session_id = p_session and guardian_id = me and status = 'pending_payment'
     and hold_expires_at <= now()
     and coalesce(child_id, '00000000-0000-0000-0000-000000000000'::uuid)
       = coalesce(p_child, '00000000-0000-0000-0000-000000000000'::uuid);

  if public.workshop_seats_taken(p_session) >= s.capacity then
    raise exception 'اكتملت مقاعد هذا الموعد' using errcode = '23514';
  end if;

  st := case when s.price_egp > 0 then 'pending_payment' else 'confirmed' end;
  insert into public.workshop_bookings (session_id, guardian_id, child_id, status, amount)
  values (p_session, me, p_child, st, s.price_egp)
  returning id into bid;

  if st = 'confirmed' then
    perform public.notify_user(me, 'تم تأكيد حجزك', 'حُجز مقعدك في «' || s.offering_title || '».', '/account');
  else
    perform public.notify_user(me, 'حُجز مقعدك مؤقتًا',
      'ارفع إيصال الدفع خلال 24 ساعة لتأكيد مقعدك في «' || s.offering_title || '».', '/account');
  end if;
  return bid;
end;
$$;
revoke execute on function public.book_workshop(uuid, uuid) from public, anon;
grant execute on function public.book_workshop(uuid, uuid) to authenticated;

-- ── ٥) إيصال الدفع (ولي الأمر) ─────────────────────────────────
create or replace function public.submit_workshop_receipt(p_booking uuid, p_method text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  b record;
  cap integer;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into b from public.workshop_bookings where id = p_booking;
  if not found or b.guardian_id is distinct from me then
    raise exception 'الحجز غير موجود أو ليس لك' using errcode = '42501';
  end if;
  -- نقفل الموعد أولًا (الترتيب نفسه في كل الدوال) ثم نعيد قراءة الحجز تحت القفل.
  select capacity into cap from public.workshop_sessions where id = b.session_id for update;
  select * into b from public.workshop_bookings where id = p_booking for update;
  if b.status is distinct from 'pending_payment' then
    raise exception 'لا يمكن إرسال إيصال لهذا الحجز الآن' using errcode = '23514';
  end if;
  if b.hold_expires_at <= now() and public.workshop_seats_taken(b.session_id) >= cap then
    raise exception 'انتهت مهلة الحجز واكتملت المقاعد' using errcode = '23514';
  end if;

  if p_path is null or char_length(p_path) > 200
     or p_path not like me::text || '/' || p_booking::text || '/%' or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  update public.workshop_bookings
     set status = 'awaiting_verification', payment_method = p_method, receipt_path = p_path, updated_at = now()
   where id = p_booking;
  perform public.notify_staff('canConfirmPayments', 'إيصال دفع لحجز ورشة',
    'وصل إيصال حجز ورشة ويحتاج مراجعة.', '/admin/offerings');
end;
$$;
revoke execute on function public.submit_workshop_receipt(uuid, text, text) from public, anon;
grant execute on function public.submit_workshop_receipt(uuid, text, text) to authenticated;

-- ── ٦) إلغاء الحجز قبل الدفع (ولي الأمر) ───────────────────────
create or replace function public.cancel_workshop_booking(p_booking uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  b record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into b from public.workshop_bookings where id = p_booking for update;
  if not found or b.guardian_id is distinct from auth.uid() then
    raise exception 'الحجز غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if b.status is distinct from 'pending_payment' then
    raise exception 'بعد إرسال الدفع يُلغى الحجز عبر الدعم' using errcode = '23514';
  end if;
  update public.workshop_bookings
     set status = 'cancelled', cancelled_reason = 'ألغاه ولي الأمر', updated_at = now()
   where id = p_booking;
end;
$$;
revoke execute on function public.cancel_workshop_booking(uuid) from public, anon;
grant execute on function public.cancel_workshop_booking(uuid) to authenticated;

-- ── ٧) حجوزاتي (ولي الأمر) ─────────────────────────────────────
create or replace function public.my_workshop_bookings()
returns table (
  booking_id uuid, status text, amount numeric, hold_expires_at timestamptz,
  payment_method text, created_at timestamptz,
  offering_title text, starts_at timestamptz, duration_minutes integer,
  host_name text, guest_name text, session_status text, child_name text
) language sql stable security definer set search_path = public as $$
  select b.id, b.status, b.amount, b.hold_expires_at, b.payment_method, b.created_at,
         o.title, s.starts_at, s.duration_minutes, s.host_name, s.guest_name, s.status, c.full_name
    from public.workshop_bookings b
    join public.workshop_sessions s on s.id = b.session_id
    join public.offerings o on o.id = s.offering_id
    left join public.child_profiles c on c.id = b.child_id
   where b.guardian_id = auth.uid()
   order by s.starts_at desc, b.created_at desc;
$$;
revoke execute on function public.my_workshop_bookings() from public, anon;
grant execute on function public.my_workshop_bookings() to authenticated;

-- ── ٨) إدارة المواعيد (صلاحية المحتوى) ─────────────────────────
create or replace function public.admin_add_workshop_session(
  p_offering uuid, p_starts_at timestamptz, p_duration integer, p_capacity integer, p_price numeric,
  p_host text, p_guest text, p_guest_bio text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  sid uuid;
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
  insert into public.workshop_sessions
    (offering_id, starts_at, duration_minutes, capacity, price_egp, host_name, guest_name, guest_bio, created_by)
  values (p_offering, p_starts_at, p_duration, p_capacity, coalesce(p_price, 0), btrim(coalesce(p_host, '')),
          nullif(btrim(coalesce(p_guest, '')), ''), nullif(btrim(coalesce(p_guest_bio, '')), ''), auth.uid())
  returning id into sid;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'create', 'workshop_sessions', sid::text,
          jsonb_build_object('offering', p_offering, 'starts_at', p_starts_at, 'capacity', p_capacity));
  return sid;
end;
$$;
revoke execute on function public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text) from public, anon;
grant execute on function public.admin_add_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text) to authenticated;

create or replace function public.admin_update_workshop_session(
  p_id uuid, p_starts_at timestamptz, p_duration integer, p_capacity integer, p_price numeric,
  p_host text, p_guest text, p_guest_bio text
) returns void language plpgsql security definer set search_path = public as $$
declare
  s record;
  taken integer;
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

  update public.workshop_sessions
     set starts_at = p_starts_at, duration_minutes = p_duration, capacity = p_capacity,
         price_egp = coalesce(p_price, 0), host_name = btrim(coalesce(p_host, '')),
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
          jsonb_build_object('starts_at', p_starts_at, 'capacity', p_capacity, 'price', coalesce(p_price, 0)));
end;
$$;
revoke execute on function public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text) from public, anon;
grant execute on function public.admin_update_workshop_session(uuid, timestamptz, integer, integer, numeric, text, text, text) to authenticated;

create or replace function public.admin_cancel_workshop_session(p_id uuid, p_reason text)
returns integer language plpgsql security definer set search_path = public as $$
declare
  s record;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  n integer;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى' using errcode = '42501';
  end if;
  if reason is null then
    raise exception 'اكتب سبب الإلغاء' using errcode = '23514';
  end if;
  select * into s from public.workshop_sessions where id = p_id for update;
  if not found or s.status <> 'scheduled' then
    raise exception 'الموعد غير موجود أو أُلغي' using errcode = '23514';
  end if;

  insert into public.notifications (recipient_id, title, message, link)
  select distinct b.guardian_id, 'أُلغي موعد ورشة',
         'أُلغي موعد ورشة حجزت فيها: ' || reason || '. سنتواصل معك بشأن استرداد المبلغ إن كنت دفعت.', '/account'
    from public.workshop_bookings b
   where b.session_id = p_id and b.status <> 'cancelled';
  update public.workshop_bookings
     set status = 'cancelled', cancelled_reason = 'أُلغي الموعد: ' || reason, updated_at = now()
   where session_id = p_id and status <> 'cancelled';
  get diagnostics n = row_count;
  update public.workshop_sessions
     set status = 'cancelled', cancelled_reason = reason, updated_at = now() where id = p_id;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'cancel', 'workshop_sessions', p_id::text,
          jsonb_build_object('reason', reason, 'bookings_cancelled', n));
  return n;
end;
$$;
revoke execute on function public.admin_cancel_workshop_session(uuid, text) from public, anon;
grant execute on function public.admin_cancel_workshop_session(uuid, text) to authenticated;

-- ── ٩) قرارات الحجز (صلاحية تأكيد الدفع) ────────────────────────
create or replace function public.admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  b record;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  cap integer;
begin
  if auth.uid() is null or not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;
  select * into b from public.workshop_bookings where id = p_booking;
  if not found then
    raise exception 'الحجز غير موجود' using errcode = '23514';
  end if;
  select capacity into cap from public.workshop_sessions where id = b.session_id for update;
  select * into b from public.workshop_bookings where id = p_booking for update;
  if b.status is distinct from 'awaiting_verification' then
    raise exception 'الحجز ليس بانتظار التأكيد' using errcode = '23514';
  end if;

  if p_approve then
    update public.workshop_bookings set status = 'confirmed', updated_at = now() where id = p_booking;
    perform public.notify_user(b.guardian_id, 'تم تأكيد حجزك', 'استلمنا الدفع وتأكد مقعدك في الورشة.', '/account');
  else
    update public.workshop_bookings
       set status = 'pending_payment', receipt_path = null, payment_method = null,
           hold_expires_at = now() + interval '24 hours', updated_at = now()
     where id = p_booking;
    perform public.notify_user(b.guardian_id, 'تعذّر تأكيد الدفع',
      coalesce(note, 'لم نتمكن من تأكيد الإيصال. أعد رفع إيصال واضح خلال 24 ساعة.'), '/account');
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), case when p_approve then 'approve' else 'reject' end, 'workshop_bookings', p_booking::text,
          jsonb_build_object('note', note));
end;
$$;
revoke execute on function public.admin_decide_workshop_booking(uuid, boolean, text) from public, anon;
grant execute on function public.admin_decide_workshop_booking(uuid, boolean, text) to authenticated;

create or replace function public.admin_cancel_workshop_booking(p_booking uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  b record;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if auth.uid() is null or not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;
  if reason is null then
    raise exception 'اكتب سبب الإلغاء' using errcode = '23514';
  end if;
  select * into b from public.workshop_bookings where id = p_booking for update;
  if not found or b.status = 'cancelled' then
    raise exception 'الحجز غير موجود أو أُلغي' using errcode = '23514';
  end if;
  update public.workshop_bookings
     set status = 'cancelled', cancelled_reason = reason, updated_at = now() where id = p_booking;
  perform public.notify_user(b.guardian_id, 'أُلغي حجزك في ورشة', reason, '/account');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'cancel', 'workshop_bookings', p_booking::text, jsonb_build_object('reason', reason));
end;
$$;
revoke execute on function public.admin_cancel_workshop_booking(uuid, text) from public, anon;
grant execute on function public.admin_cancel_workshop_booking(uuid, text) to authenticated;

-- ── ١٠) القراءة الإدارية ───────────────────────────────────────
create or replace function public.admin_workshop_sessions()
returns table (
  id uuid, offering_id uuid, starts_at timestamptz, duration_minutes integer, capacity integer,
  seats_taken integer, awaiting_review integer, price_egp numeric,
  host_name text, guest_name text, guest_bio text, status text, cancelled_reason text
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
           s.price_egp, s.host_name, s.guest_name, s.guest_bio, s.status, s.cancelled_reason
      from public.workshop_sessions s
     order by s.starts_at desc;
end;
$$;
revoke execute on function public.admin_workshop_sessions() from public, anon;
grant execute on function public.admin_workshop_sessions() to authenticated;

create or replace function public.admin_workshop_bookings()
returns table (
  booking_id uuid, session_id uuid, offering_title text, starts_at timestamptz, status text, amount numeric,
  payment_method text, receipt_path text, hold_expires_at timestamptz, created_at timestamptz,
  guardian_name text, guardian_phone text, child_name text, cancelled_reason text
) language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;
  return query
    select b.id, b.session_id, o.title, s.starts_at, b.status, b.amount, b.payment_method,
           case when b.status = 'awaiting_verification' then b.receipt_path end,
           b.hold_expires_at, b.created_at, g.full_name, g.phone, c.full_name, b.cancelled_reason
      from public.workshop_bookings b
      join public.workshop_sessions s on s.id = b.session_id
      join public.offerings o on o.id = s.offering_id
      join public.user_profiles g on g.id = b.guardian_id
      left join public.child_profiles c on c.id = b.child_id
     order by (b.status = 'awaiting_verification') desc, s.starts_at desc, b.created_at desc;
end;
$$;
revoke execute on function public.admin_workshop_bookings() from public, anon;
grant execute on function public.admin_workshop_bookings() to authenticated;
