-- ═══════════════════════════════════════════════════════════════
-- الغرض: يطلب الطالب (حساب ابن مرتبط بولي أمر) باقة أو موعد ورشة ويرسله لولي أمره، فيوافق أو يعتذر قبل أي خطوة دفع (قرار المالك 7 نوفمبر).
-- الفكرة:
--   • جدول purchase_requests مغلق (RLS بلا سياسات)؛ كل الوصول عبر دوال SECURITY DEFINER تتحقق من الهوية والملكية.
--   • request_purchase: الطالب لحسابه فقط، الهدف متاح ومناسب لعمره، بلا تكرار لطلب معلّق ولا أكثر من 5 معلّقة، والملاحظة بلا بيانات تواصل خارجية.
--   • decide_purchase_request: ولي الأمر صاحب الابن فقط؛ الموافقة لا تنشئ اشتراكًا ولا حجزًا ولا دفعًا، بل تفتح له الخطوة التالية في حسابه.
--   • قراءة الطالب وولي الأمر عبر دالتين؛ حالة «أُنجز» تُحسب (يوجد اشتراك/حجز لاحق للموافقة) دون لمس دوال الاشتراك والحجز.
-- الأثر: جدول ودوال جديدة فقط؛ لا تغيير في جداول أو دوال قائمة. الإغلاق/الفتح بمفتاح requests.student_open في تطبيق الويب.
-- الرجوع: drop function public.request_purchase(text, uuid, uuid, text), public.cancel_purchase_request(uuid),
--   public.decide_purchase_request(uuid, boolean, text), public.my_purchase_requests(), public.guardian_purchase_requests(),
--   public.pending_purchase_requests_count(); drop table public.purchase_requests;
-- التحقق: supabase/tests/purchase_requests.test.sql
-- ═══════════════════════════════════════════════════════════════

create table public.purchase_requests (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.child_profiles (id) on delete cascade,
  guardian_id   uuid not null references public.user_profiles (id) on delete cascade,
  requested_by  uuid not null references public.user_profiles (id) on delete cascade,
  kind          text not null check (kind in ('plan', 'workshop')),
  plan_id       uuid references public.program_plans (id) on delete cascade,
  session_id    uuid references public.workshop_sessions (id) on delete cascade,
  note          text check (note is null or char_length(note) <= 300),
  status        text not null default 'pending' check (status in ('pending', 'approved', 'declined', 'cancelled')),
  decided_at    timestamptz,
  decision_note text check (decision_note is null or char_length(decision_note) <= 300),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (
    (kind = 'plan' and plan_id is not null and session_id is null)
    or (kind = 'workshop' and session_id is not null and plan_id is null)
  )
);

create index purchase_requests_guardian_idx on public.purchase_requests (guardian_id, status, created_at desc);
create index purchase_requests_requester_idx on public.purchase_requests (requested_by, created_at desc);
create index purchase_requests_child_idx on public.purchase_requests (child_id);
create index purchase_requests_plan_idx on public.purchase_requests (plan_id) where plan_id is not null;
create index purchase_requests_session_idx on public.purchase_requests (session_id) where session_id is not null;
-- طلب معلّق واحد لكل ابن وهدف.
create unique index purchase_requests_one_pending_plan
  on public.purchase_requests (child_id, plan_id) where status = 'pending' and kind = 'plan';
create unique index purchase_requests_one_pending_session
  on public.purchase_requests (child_id, session_id) where status = 'pending' and kind = 'workshop';

alter table public.purchase_requests enable row level security;
revoke all on public.purchase_requests from anon, authenticated;

-- ── ١) الطالب يرسل طلبًا ───────────────────────────────────────
create or replace function public.request_purchase(p_kind text, p_plan uuid default null, p_session uuid default null, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  c record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
  child_age integer;
  target_name text;
  rid uuid;
  pl record;
  s record;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select cp.* into c
    from public.child_profiles cp
    join public.user_profiles u on u.id = cp.account_profile_id
   where cp.account_profile_id = me and cp.archived_at is null
     and u.archived_at is null and u.suspended_at is null;
  if not found then
    raise exception 'الطلب لحسابات الأبناء المرتبطة بولي أمر' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('plan', 'workshop') then
    raise exception 'نوع الطلب غير صالح' using errcode = '23514';
  end if;
  if note_clean is not null then
    if char_length(note_clean) > 300 then
      raise exception 'الملاحظة طويلة (الحد 300 حرف)' using errcode = '23514';
    end if;
    if public.contains_contact_info(note_clean) then
      raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل' using errcode = '23514';
    end if;
  end if;
  if (select count(*) from public.purchase_requests where child_id = c.id and status = 'pending') >= 5 then
    raise exception 'لديك 5 طلبات بانتظار ولي أمرك. انتظر ردّه أو ألغِ أحدها' using errcode = '23514';
  end if;

  if p_kind = 'plan' then
    if p_plan is null then
      raise exception 'اختر الباقة' using errcode = '23514';
    end if;
    select pp.id, pp.name, pr.age_band, pr.is_active as program_active, pp.is_active as plan_active
      into pl
      from public.program_plans pp join public.programs pr on pr.id = pp.program_id
     where pp.id = p_plan;
    if not found or not pl.plan_active or not pl.program_active then
      raise exception 'هذه الباقة غير متاحة' using errcode = '23514';
    end if;
    if public.age_band_for(c.birth_date) is distinct from pl.age_band then
      raise exception 'هذه الباقة لا تناسب عمرك' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.purchase_requests
       where child_id = c.id and plan_id = p_plan and status = 'pending'
    ) then
      raise exception 'أرسلتَ طلبًا لهذه الباقة وهو بانتظار ولي أمرك' using errcode = '23514';
    end if;
    target_name := pl.name;
    insert into public.purchase_requests (child_id, guardian_id, requested_by, kind, plan_id, note)
    values (c.id, c.guardian_id, me, 'plan', p_plan, note_clean)
    returning id into rid;
  else
    if p_session is null then
      raise exception 'اختر موعد الورشة' using errcode = '23514';
    end if;
    select ws.id, ws.status, ws.starts_at, ws.capacity, o.title, o.status as offering_status, o.age_min, o.age_max
      into s
      from public.workshop_sessions ws join public.offerings o on o.id = ws.offering_id
     where ws.id = p_session;
    if not found or s.status <> 'scheduled' or s.offering_status <> 'published' then
      raise exception 'هذا الموعد غير متاح' using errcode = '23514';
    end if;
    if s.starts_at <= now() then
      raise exception 'انتهى موعد هذه الورشة' using errcode = '23514';
    end if;
    child_age := extract(year from age(current_date, c.birth_date))::integer;
    if s.age_min is not null and s.age_max is not null
       and (child_age < s.age_min or child_age > s.age_max) then
      raise exception 'عمرك خارج الفئة العمرية لهذه الورشة' using errcode = '23514';
    end if;
    if public.workshop_seats_taken(p_session) >= s.capacity then
      raise exception 'اكتملت مقاعد هذا الموعد' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.purchase_requests
       where child_id = c.id and session_id = p_session and status = 'pending'
    ) then
      raise exception 'أرسلتَ طلبًا لهذا الموعد وهو بانتظار ولي أمرك' using errcode = '23514';
    end if;
    target_name := s.title;
    insert into public.purchase_requests (child_id, guardian_id, requested_by, kind, session_id, note)
    values (c.id, c.guardian_id, me, 'workshop', p_session, note_clean)
    returning id into rid;
  end if;

  perform public.notify_user(c.guardian_id, 'طلب جديد من ' || c.full_name,
    'يطلب ' || c.full_name || ' «' || target_name || '». راجع الطلب ووافق أو اعتذر قبل أي دفع.',
    '/account/requests');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (me, 'create', 'purchase_requests', rid, jsonb_build_object('kind', p_kind, 'child_id', c.id));
  return rid;
end;
$$;
revoke execute on function public.request_purchase(text, uuid, uuid, text) from public, anon;
grant execute on function public.request_purchase(text, uuid, uuid, text) to authenticated;

-- ── ٢) الطالب يلغي طلبه المعلّق ─────────────────────────────────
create or replace function public.cancel_purchase_request(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r record;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into r from public.purchase_requests where id = p_id for update;
  if not found or r.requested_by is distinct from me then
    raise exception 'الطلب غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    raise exception 'لا يمكن إلغاء طلب تم الرد عليه' using errcode = '23514';
  end if;
  update public.purchase_requests set status = 'cancelled', updated_at = now() where id = p_id;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (me, 'cancel', 'purchase_requests', p_id, '{}'::jsonb);
end;
$$;
revoke execute on function public.cancel_purchase_request(uuid) from public, anon;
grant execute on function public.cancel_purchase_request(uuid) to authenticated;

-- ── ٣) ولي الأمر يوافق أو يعتذر ─────────────────────────────────
create or replace function public.decide_purchase_request(p_id uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
  child_name text;
  target_name text;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_approve is null then
    raise exception 'اختر الموافقة أو الاعتذار' using errcode = '23514';
  end if;
  if note_clean is not null then
    if char_length(note_clean) > 300 then
      raise exception 'الملاحظة طويلة (الحد 300 حرف)' using errcode = '23514';
    end if;
    if public.contains_contact_info(note_clean) then
      raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل' using errcode = '23514';
    end if;
  end if;
  select * into r from public.purchase_requests where id = p_id for update;
  if not found or r.guardian_id is distinct from me then
    raise exception 'الطلب غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    raise exception 'تم الرد على هذا الطلب مسبقًا' using errcode = '23514';
  end if;

  update public.purchase_requests
     set status = case when p_approve then 'approved' else 'declined' end,
         decided_at = now(), decision_note = note_clean, updated_at = now()
   where id = p_id;

  select full_name into child_name from public.child_profiles where id = r.child_id;
  select case when r.kind = 'plan'
              then (select name from public.program_plans where id = r.plan_id)
              else (select o.title from public.workshop_sessions ws join public.offerings o on o.id = ws.offering_id where ws.id = r.session_id)
         end into target_name;
  perform public.notify_user(r.requested_by,
    case when p_approve then 'وافق ولي أمرك على طلبك' else 'ولي أمرك لم يوافق على طلبك' end,
    case when p_approve
         then 'وافق على «' || coalesce(target_name, 'طلبك') || '». سيُكمل هو الاشتراك والدفع.'
         else 'لم يوافق الآن على «' || coalesce(target_name, 'طلبك') || '». يمكنك التحدث معه.' end,
    '/student/requests');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (me, case when p_approve then 'approve' else 'decline' end, 'purchase_requests', p_id,
          jsonb_build_object('child_id', r.child_id));
end;
$$;
revoke execute on function public.decide_purchase_request(uuid, boolean, text) from public, anon;
grant execute on function public.decide_purchase_request(uuid, boolean, text) to authenticated;

-- ── ٤) قراءة الطالب لطلباته ─────────────────────────────────────
create or replace function public.my_purchase_requests()
returns table (
  request_id uuid, kind text, target_name text, sessions_count integer, starts_at timestamptz,
  status text, note text, decision_note text, created_at timestamptz, decided_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select r.id, r.kind,
         case when r.kind = 'plan' then pp.name else o.title end,
         pp.sessions_count, ws.starts_at,
         r.status, r.note, r.decision_note, r.created_at, r.decided_at
    from public.purchase_requests r
    left join public.program_plans pp on pp.id = r.plan_id
    left join public.workshop_sessions ws on ws.id = r.session_id
    left join public.offerings o on o.id = ws.offering_id
   where r.requested_by = auth.uid()
   order by r.created_at desc
   limit 100;
$$;
revoke execute on function public.my_purchase_requests() from public, anon;
grant execute on function public.my_purchase_requests() to authenticated;

-- ── ٥) قراءة ولي الأمر لطلبات أبنائه ────────────────────────────
-- fulfilled: وُجد بعد الموافقة اشتراك غير ملغى (للباقة) أو حجز غير ملغى (للورشة). available: الهدف ما زال متاحًا.
create or replace function public.guardian_purchase_requests()
returns table (
  request_id uuid, child_id uuid, child_name text, kind text, plan_id uuid, session_id uuid,
  target_name text, sessions_count integer, price numeric, starts_at timestamptz,
  status text, note text, decision_note text, created_at timestamptz, decided_at timestamptz,
  fulfilled boolean, available boolean
)
language sql stable security definer set search_path = public as $$
  select r.id, r.child_id, c.full_name, r.kind, r.plan_id, r.session_id,
         case when r.kind = 'plan' then pp.name else o.title end,
         pp.sessions_count,
         case when r.kind = 'plan' then pp.price_total else ws.price_egp end,
         ws.starts_at,
         r.status, r.note, r.decision_note, r.created_at, r.decided_at,
         case
           when r.status <> 'approved' then false
           when r.kind = 'plan' then exists (
             select 1 from public.enrollments e
              where e.child_id = r.child_id and e.plan_id = r.plan_id
                and e.status::text <> 'cancelled' and e.created_at >= r.decided_at)
           else exists (
             select 1 from public.workshop_bookings b
              where b.child_id = r.child_id and b.session_id = r.session_id
                and b.status <> 'cancelled' and b.created_at >= r.decided_at)
         end,
         case
           when r.kind = 'plan' then coalesce(pp.is_active and pr.is_active, false)
           else coalesce(ws.status = 'scheduled' and ws.starts_at > now() and o.status = 'published', false)
         end
    from public.purchase_requests r
    join public.child_profiles c on c.id = r.child_id
    left join public.program_plans pp on pp.id = r.plan_id
    left join public.programs pr on pr.id = pp.program_id
    left join public.workshop_sessions ws on ws.id = r.session_id
    left join public.offerings o on o.id = ws.offering_id
   where r.guardian_id = auth.uid()
   order by (r.status = 'pending') desc, r.created_at desc
   limit 200;
$$;
revoke execute on function public.guardian_purchase_requests() from public, anon;
grant execute on function public.guardian_purchase_requests() to authenticated;

-- عدّاد الطلبات المعلّقة لشارة القائمة.
create or replace function public.pending_purchase_requests_count()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer from public.purchase_requests
   where guardian_id = auth.uid() and status = 'pending';
$$;
revoke execute on function public.pending_purchase_requests_count() from public, anon;
grant execute on function public.pending_purchase_requests_count() to authenticated;
