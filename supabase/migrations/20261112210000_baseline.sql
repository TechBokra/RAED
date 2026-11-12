-- الغرض: خط أساس واحد يمثّل قاعدة رائد كما هي في 12 نوفمبر 2026، بديلًا عن 58 migration تراكمية (نظّفنا التاريخ قبل أول أسرة حقيقية).
-- الفكرة: مُولَّد من الحالة النهائية (pg_dump) لا مكتوب باليد: الأنواع والجداول والدوال ثم البيانات المرجعية (الشارات والأسئلة الشائعة وعبارات المرشد
--   وقواعد النقاط والإعدادات) ثم القيود والفهارس والمشغّلات والسياسات والصلاحيات، وفي آخره ما يخص Supabase (مشغّلات auth وحاوية الإيصالات وسياساتها).
-- التحقق: بُني مرتين من الصفر (58 ملفًا القديمة وهذا الملف) فتطابق تفريغ المخطط والبيانات حرفيًا، وتمرّ اختبارات القاعدة كلها عليه.
-- التاريخ القديم: الفرع `archive/migrations-pre-baseline` (ملف لكل ميزة بتعليقاتها). أي تغيير جديد = migration جديدة بعد هذا الملف، ولا يُعدَّل هذا الملف.
-- الإنتاج: لا يُشغَّل هذا الملف عليه (مطبَّق فعليًا)؛ سجل الـmigrations هناك يُستبدل بإدخال واحد بنفس الإصدار (docs/migrations-baseline.md).

set check_function_bodies = false;

-- الصلاحيات الافتراضية (تمنح anon/authenticated/service_role كل شيء) تُعلَّق أثناء الإنشاء، فتصف أوامر GRANT/REVOKE أدناه
-- الصلاحيات الفعلية لكل كائن بدقة، ثم تُستعاد في آخر الملف.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;

--
-- Name: age_band; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.age_band AS ENUM (
    '6-9',
    '10-12',
    '13-15',
    '16-18'
);


--
-- Name: assignment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.assignment_status AS ENUM (
    'pending',
    'answered',
    'expired'
);


--
-- Name: challenge_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.challenge_status AS ENUM (
    'draft',
    'reviewed',
    'published'
);


--
-- Name: challenge_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.challenge_type AS ENUM (
    'mcq',
    'true_false',
    'situation',
    'sequence',
    'fill_blank',
    'emotion_image'
);


--
-- Name: change_request_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.change_request_status AS ENUM (
    'pending',
    'approved',
    'rejected',
    'cancelled'
);


--
-- Name: content_domain; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.content_domain AS ENUM (
    'psychological',
    'social',
    'religious',
    'health',
    'personal'
);


--
-- Name: enrollment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.enrollment_status AS ENUM (
    'pending_payment',
    'awaiting_verification',
    'active',
    'paused',
    'completed',
    'cancelled'
);


--
-- Name: incident_category; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.incident_category AS ENUM (
    'child_safety',
    'wellbeing_concern',
    'conduct',
    'session_control',
    'technical',
    'other'
);


--
-- Name: incident_severity; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.incident_severity AS ENUM (
    'normal',
    'urgent'
);


--
-- Name: incident_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.incident_status AS ENUM (
    'open',
    'in_progress',
    'resolved'
);


--
-- Name: instructor_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.instructor_status AS ENUM (
    'pending_training',
    'pending_approval',
    'active',
    'suspended'
);


--
-- Name: referral_level; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.referral_level AS ENUM (
    'pedagogical',
    'psychological',
    'imminent'
);


--
-- Name: session_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.session_status AS ENUM (
    'unscheduled',
    'pending',
    'scheduled',
    'confirmed',
    'completed',
    'missed_student',
    'missed_instructor',
    'cancelled'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'guardian',
    'student',
    'instructor',
    'general_supervisor',
    'super_admin',
    'member'
);


--
-- Name: accept_trainer_charter(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_trainer_charter(p_version text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  me uuid := public.my_instructor_id();
begin
  if me is null then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  if p_version is distinct from public.current_charter_version() then
    raise exception 'نسخة الميثاق قديمة: حدّث الصفحة وأعد القراءة' using errcode = '23514';
  end if;
  insert into public.trainer_safeguarding (instructor_id, charter_version, charter_accepted_at)
  values (me, p_version, now())
  on conflict (instructor_id) do update
    set charter_version = excluded.charter_version, charter_accepted_at = excluded.charter_accepted_at, updated_at = now();
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'trainer_charter_accepted', 'instructor', me::text, jsonb_build_object('version', p_version));
end;
$$;


--
-- Name: accreditations_pipeline_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accreditations_pipeline_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  exempt boolean;
begin
  if auth.uid() is not null and new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    select pipeline_exempt into exempt from public.instructors where id = new.instructor_id;
    if not coalesce(exempt, false) and not public.trainer_pipeline_complete(new.instructor_id) then
      raise exception 'لا يُعتمد المدرب قبل اجتياز كل مراحل مساره' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;


--
-- Name: acts_as_guardian_role(public.user_role, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.acts_as_guardian_role(r public.user_role, bd date) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select r = 'guardian'
      or (r = 'member' and bd is not null and date_part('year', age(current_date, bd)) >= 18)
$$;


--
-- Name: admin_accept_join_request(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_accept_join_request(p_request uuid, p_user uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  target record;
  ins_id uuid;
begin
  if not (public.has_permission('canManageUsers') and public.has_permission('canManageInstructors')) then
    raise exception 'قبول المدرب يحتاج صلاحيتي المستخدمين والمدربين' using errcode = '42501';
  end if;

  select * into r from public.join_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('accepted', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  select * into target from public.user_profiles where id = p_user for update;
  if not found or target.role is distinct from 'guardian'
     or exists (select 1 from public.child_profiles where guardian_id = p_user)
     or exists (select 1 from public.enrollments where guardian_id = p_user) then
    raise exception 'الحساب غير صالح للترقية إلى مدرب' using errcode = '23514';
  end if;

  update public.user_profiles
     set role = 'instructor', phone = r.phone, full_name = left(r.full_name, 120)
   where id = p_user;
  insert into public.instructors (user_id, display_name, status, specialties, years_experience)
  values (p_user, left(r.full_name, 120), 'pending_training',
          (select coalesce(array_agg(d::text order by d::text), '{}') from unnest(r.domains) d),
          r.experience_years)
  returning id into ins_id;

  update public.join_requests
     set status = 'accepted', user_id = p_user, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'join_request_accepted', 'join_requests', p_request::text,
          jsonb_build_object('instructor_id', ins_id));

  return ins_id;
end;
$$;


--
-- Name: admin_add_measurement_items(public.content_domain, public.age_band, text, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_add_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  it    jsonb;
  pos   integer;
  n     integer := 0;
  body_ text;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_source not in ('child', 'trainer', 'guardian') or p_form not in ('A', 'B') then
    raise exception 'مصدر أو نسخة غير صالحة.' using errcode = '23514';
  end if;
  if p_source = 'child' and p_age = '6-9' then
    raise exception 'لا بنود للطفل في فئة 6–9 (يجيب من 10 سنوات).' using errcode = '23514';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'أضف من بند إلى 30 بندًا.' using errcode = '23514';
  end if;
  select coalesce(max(position), 0) into pos from public.measurement_items
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form;
  if pos + jsonb_array_length(p_items) > 30 then
    raise exception 'المجموعة لا تتجاوز 30 بندًا.' using errcode = '23514';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    body_ := btrim(coalesce(it ->> 'body', ''));
    if char_length(body_) < 3 or char_length(body_) > 300 then
      raise exception 'نص البند من 3 إلى 300 حرف.' using errcode = '23514';
    end if;
    pos := pos + 1;
    insert into public.measurement_items (domain, age_band, source, form, position, body, reverse)
    values (p_domain, p_age, p_source, p_form, pos, body_, coalesce((it ->> 'reverse')::boolean, false));
    n := n + 1;
  end loop;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'create', 'measurement_items', p_domain::text || '/' || p_age::text || '/' || p_source || '/' || p_form,
          jsonb_build_object('count', n));
  return n;
end;
$$;


--
-- Name: admin_add_workshop_session(uuid, timestamp with time zone, integer, integer, numeric, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_add_workshop_session(p_offering uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_approve_measurement_items(public.content_domain, public.age_band, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_approve_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  n integer;
  total integer;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select count(*) into total from public.measurement_items
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form;
  if total < 3 then
    raise exception 'لا يُعتمد مقياس بأقل من 3 بنود.' using errcode = '23514';
  end if;
  update public.measurement_items
     set status = 'approved', approved_by = auth.uid(), approved_at = now(), updated_at = now()
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form and status = 'draft';
  get diagnostics n = row_count;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'approve', 'measurement_items', p_domain::text || '/' || p_age::text || '/' || p_source || '/' || p_form,
          jsonb_build_object('approved', n));
  return n;
end;
$$;


--
-- Name: admin_assigned_challenge_ids(uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_assigned_challenge_ids(p_ids uuid[]) RETURNS SETOF uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  return query
    select distinct a.item_id from public.challenge_assignments a where a.item_id = any (p_ids);
end;
$$;


--
-- Name: admin_cancel_workshop_booking(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_cancel_workshop_booking(p_booking uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_cancel_workshop_session(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_cancel_workshop_session(p_id uuid, p_reason text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_challenge_pool_health(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_challenge_pool_health() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_min constant integer := 3;
  v_matrix jsonb;
  v_plans jsonb;
  v_enroll jsonb;
begin
  if not (public.has_permission('canManageContent') or public.is_admin()) then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  with sess as (
    select p.age_band, ps.domain,
           (select count(*) from public.challenge_items i where i.program_session_id = ps.id and i.status = 'published')::int as pub,
           (select count(*) from public.challenge_items i where i.program_session_id = ps.id)::int as total
      from public.program_sessions ps join public.programs p on p.id = ps.program_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'age_band', m.age_band, 'domain', m.domain, 'sessions', m.sessions,
           'covered_sessions', m.covered, 'published', m.published, 'unpublished', m.total - m.published
         ) order by m.age_band, m.domain), '[]'::jsonb)
    into v_matrix
    from (
      select age_band, domain, count(*)::int as sessions,
             (count(*) filter (where pub >= v_min))::int as covered,
             sum(pub)::int as published, sum(total)::int as total
        from sess group by age_band, domain
    ) m;

  with sess as (
    select ps.program_id, ps.position,
           (select count(*) from public.challenge_items i where i.program_session_id = ps.id and i.status = 'published')::int as pub
      from public.program_sessions ps
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'plan_id', pl.id, 'age_band', p.age_band, 'name', pl.name,
           'sessions_count', pl.sessions_count, 'is_active', pl.is_active,
           'covered_sessions', (select count(*) from sess s where s.program_id = pl.program_id and s.position <= pl.sessions_count and s.pub >= v_min),
           'published_items', (select coalesce(sum(s.pub), 0) from sess s where s.program_id = pl.program_id and s.position <= pl.sessions_count)
         ) order by p.age_band, pl.sessions_count), '[]'::jsonb)
    into v_plans
    from public.program_plans pl join public.programs p on p.id = pl.program_id;

  with rem as (
    select e.id as enrollment_id,
           (select count(*) from public.challenge_items i
             where i.status = 'published' and i.age_band = pr.age_band and i.domain = any (pr.domains)
               and not exists (select 1 from public.challenge_assignments x where x.child_id = e.child_id and x.item_id = i.id))::int as remaining,
           exists (select 1 from public.challenge_assignments x where x.child_id = e.child_id and x.assigned_for = public.cairo_today()) as has_today
      from public.enrollments e
      join public.program_plans pl on pl.id = e.plan_id
      join public.programs pr on pr.id = pl.program_id
     where e.status = 'active'
  )
  select jsonb_build_object(
           'active', (select count(*) from rem),
           'without_today', (select count(*) from rem where not has_today),
           'empty_pool', (select count(*) from rem where remaining = 0),
           'low_pool', (select count(*) from rem where remaining between 1 and 6),
           'lowest', coalesce((select jsonb_agg(jsonb_build_object('enrollment_id', x.enrollment_id, 'remaining', x.remaining))
                                 from (select * from rem order by remaining, enrollment_id limit 10) x), '[]'::jsonb)
         ) into v_enroll;

  return jsonb_build_object('min_per_session', v_min, 'matrix', v_matrix, 'plans', v_plans, 'enrollments', v_enroll);
end;
$$;


--
-- Name: admin_data_map_scan(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_data_map_scan() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_decide_installment(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_decide_installment(p_installment uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i record;
  e record;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;
  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found or i.status <> 'awaiting_verification' or i.seq = 1 then
    raise exception 'القسط غير موجود أو ليس بانتظار التأكيد' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = i.enrollment_id for update;

  if p_approve then
    update public.enrollment_installments
       set status = 'paid', paid_at = now(), confirmed_by = auth.uid(), caused_pause = false
     where id = p_installment;
    if i.caused_pause and e.status = 'paused'
       and not exists (select 1 from public.enrollment_installments o
                        where o.enrollment_id = e.id and o.id <> i.id and o.caused_pause and o.status <> 'paid') then
      update public.enrollments set status = 'active' where id = e.id;
    end if;
    perform public.notify_user(e.guardian_id, 'تم تأكيد القسط',
      'استلمنا القسط رقم ' || i.seq || ' وشكرًا لك.', '/account/enrollments/' || e.id);
  else
    update public.enrollment_installments
       set status = 'pending', receipt_path = null where id = p_installment;
    perform public.notify_user(e.guardian_id, 'تعذّر تأكيد القسط',
      coalesce(note, 'لم نتمكن من تأكيد الإيصال. أعد رفع إيصال واضح أو تواصل مع الدعم.'),
      '/account/enrollments/' || e.id);
  end if;
end;
$$;


--
-- Name: admin_decide_payment(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_decide_payment(p_enrollment uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;

  select * into e from public.enrollments where id = p_enrollment for update;
  if not found or e.status is distinct from 'awaiting_verification' then
    raise exception 'الاشتراك غير موجود أو ليس بانتظار التأكيد' using errcode = '23514';
  end if;

  if p_approve then
    update public.enrollments set status = 'active' where id = p_enrollment;
    perform public.notify_user(e.guardian_id, 'تم تأكيد اشتراكك',
      'استلمنا الدفع وفُعِّل الاشتراك. ستجد مواعيد جلساتك في لوحتك.', '/account');
  else
    update public.enrollments set status = 'pending_payment', receipt_path = null where id = p_enrollment;
    perform public.notify_user(e.guardian_id, 'تعذّر تأكيد الدفع',
      coalesce(note, 'لم نتمكن من تأكيد الإيصال. أعد رفع إيصال واضح أو تواصل مع الدعم.'), '/account');
  end if;
end;
$$;


--
-- Name: admin_decide_workshop_booking(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_delete_measurement_item(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_delete_measurement_item(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i public.measurement_items;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select * into i from public.measurement_items where id = p_id;
  if not found then
    raise exception 'البند غير موجود.' using errcode = '23514';
  end if;
  if i.status <> 'draft' then
    raise exception 'البند المعتمد لا يُحذف.' using errcode = '23514';
  end if;
  delete from public.measurement_items where id = p_id;
end;
$$;


--
-- Name: admin_kpis(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_kpis() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_paid constant text[] := array['active', 'paused', 'completed'];
  v_today constant date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.has_permission('canViewReports') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'people', jsonb_build_object(
      'guardians',     (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'guardians_7d',  (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '7 days'),
      'guardians_30d', (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '30 days'),
      'children',      (select count(*) from public.child_profiles where archived_at is null),
      'children_30d',  (select count(*) from public.child_profiles where created_at >= now() - interval '30 days')),
    'funnel', jsonb_build_object(
      'guardians',  (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'with_child', (select count(distinct guardian_id) from public.child_profiles where archived_at is null),
      'intro',      (select count(distinct guardian_id) from public.intro_sessions),
      'enrolled',   (select count(distinct guardian_id) from public.enrollments where status <> 'cancelled'),
      'paid',       (select count(distinct guardian_id) from public.enrollments where status::text = any (v_paid))),
    'money', jsonb_build_object(
      'confirmed_30d',   coalesce((select sum(amount) from public.enrollment_installments
                                    where status = 'paid' and paid_at >= now() - interval '30 days'), 0),
      'confirmed_total', coalesce((select sum(amount) from public.enrollment_installments where status = 'paid'), 0),
      'awaiting',        coalesce((select sum(amount) from public.enrollment_installments where status = 'awaiting_verification'), 0),
      'overdue',         coalesce((select sum(i.amount) from public.enrollment_installments i
                                    join public.enrollments e on e.id = i.enrollment_id
                                   where i.status = 'pending' and i.seq > 1 and i.due_on < v_today
                                     and e.status in ('active', 'paused')), 0)),
    'sessions', jsonb_build_object(
      'completed_30d',        (select count(*) from public.sessions where status = 'completed' and scheduled_at >= now() - interval '30 days'),
      'missed_student_30d',   (select count(*) from public.sessions where status = 'missed_student' and scheduled_at >= now() - interval '30 days'),
      'missed_instructor_30d',(select count(*) from public.sessions where status = 'missed_instructor' and scheduled_at >= now() - interval '30 days'),
      'cancelled_30d',        (select count(*) from public.sessions where status = 'cancelled' and scheduled_at >= now() - interval '30 days'),
      'upcoming_7d',          (select count(*) from public.sessions where status in ('scheduled', 'confirmed')
                                and scheduled_at > now() and scheduled_at <= now() + interval '7 days')),
    'engagement', jsonb_build_object(
      'active_children',  (select count(distinct child_id) from public.enrollments where status = 'active'),
      'answered_7d',      (select count(*) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days'),
      'answering_7d',     (select count(distinct child_id) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days')),
    'satisfaction', jsonb_build_object(
      'feedback_30d',     (select count(*) from public.session_feedback where created_at >= now() - interval '30 days'),
      'understanding',    (select round(avg(understanding)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'comfort',          (select round(avg(comfort)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'wants_continue',   (select count(*) from public.session_feedback where wants_to_continue and created_at >= now() - interval '30 days')),
    'ads', jsonb_build_object(
      'impressions_30d',  coalesce((select sum(impressions) from public.ad_stats_daily where day >= current_date - 30), 0),
      'clicks_30d',       coalesce((select sum(clicks) from public.ad_stats_daily where day >= current_date - 30), 0)));
end;
$$;


--
-- Name: admin_measurement_review_queue(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_measurement_review_queue() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  out jsonb := '[]'::jsonb;
  r record;
  doms jsonb;
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  for r in
    select distinct m.enrollment_id, m.point
      from public.measurement_responses m
     where not exists (select 1 from public.measurement_reviews v where v.enrollment_id = m.enrollment_id and v.point = m.point)
     order by 1, 2
     limit 50
  loop
    select coalesce(jsonb_agg(jsonb_build_object('domain', s.domain, 'score', s.score, 'sources', s.sources, 'level', s.level) order by s.domain), '[]'::jsonb)
      into doms from public.measurement_scores(r.enrollment_id, r.point, false) s;
    if jsonb_array_length(doms) > 0 then
      out := out || jsonb_build_array(jsonb_build_object(
        'enrollmentId', r.enrollment_id, 'point', r.point, 'domains', doms,
        'childFirstName', split_part((select c.full_name from public.enrollments e join public.child_profiles c on c.id = e.child_id where e.id = r.enrollment_id), ' ', 1)));
    end if;
  end loop;
  return out;
end;
$$;


--
-- Name: admin_record_instructor_no_show(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_record_instructor_no_show(p_session uuid, p_note text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s    public.sessions;
  note text := btrim(coalesce(p_note, ''));
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is null then
    raise exception 'الجلسة غير موجودة أو بلا مدرب' using errcode = '23514';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null or s.scheduled_at > now() then
    raise exception 'تُسجَّل عدم الحضور لجلسة فات موعدها ولم تُغلق بتقرير' using errcode = '23514';
  end if;
  if char_length(note) < 3 or char_length(note) > 500 then
    raise exception 'اكتب ملاحظة (3 إلى 500 حرف)' using errcode = '23514';
  end if;
  perform public.apply_instructor_absence(p_session, 'no_show', note);
end;
$$;


--
-- Name: admin_resolve_data_request(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_resolve_data_request(p_request uuid, p_status text, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية معالجة طلبات البيانات' using errcode = '42501';
  end if;
  if p_status not in ('in_review', 'completed', 'rejected') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if p_status = 'rejected' and note_clean is null then
    raise exception 'اكتب سبب الرفض' using errcode = '23514';
  end if;

  select * into r from public.data_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('completed', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  update public.data_requests
     set status = p_status, review_note = coalesce(note_clean, review_note),
         handled_by = auth.uid(),
         handled_at = case when p_status in ('completed', 'rejected') then now() else handled_at end
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'data_request_' || p_status, 'data_requests', p_request::text,
          jsonb_build_object('kind', r.kind));

  perform public.notify_user(
    r.requester_id,
    case p_status when 'in_review' then 'طلبك قيد المراجعة' when 'completed' then 'اكتمل طلبك' else 'تعذّر تنفيذ طلبك' end,
    case p_status when 'in_review' then 'بدأنا مراجعة طلب البيانات الخاص بك.'
                  when 'completed' then 'نفّذنا طلب البيانات الخاص بك.'
                  else coalesce(note_clean, 'راجع تفاصيل الطلب.') end,
    '/account/privacy'
  );
end;
$$;


--
-- Name: admin_review_join_request(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_review_join_request(p_request uuid, p_status text, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'ليس لديك صلاحية مراجعة طلبات الانضمام' using errcode = '42501';
  end if;
  if p_status not in ('reviewing', 'rejected') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if p_status = 'rejected' and note_clean is null then
    raise exception 'اكتب سبب الرفض' using errcode = '23514';
  end if;

  select * into r from public.join_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('accepted', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  update public.join_requests
     set status = p_status, review_note = coalesce(note_clean, review_note),
         reviewed_by = auth.uid(),
         reviewed_at = case when p_status = 'rejected' then now() else reviewed_at end
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'join_request_' || p_status, 'join_requests', p_request::text, '{}'::jsonb);
end;
$$;


--
-- Name: admin_review_measurement(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_review_measurement(p_enrollment uuid, p_point text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  if p_point not in ('baseline', 'mid', 'end') then
    raise exception 'نقطة غير صالحة.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.measurement_scores(p_enrollment, p_point, false)) then
    raise exception 'لا نتيجة مكتملة لهذه النقطة بعد (يلزم مصدران على الأقل).' using errcode = '23514';
  end if;
  insert into public.measurement_reviews (enrollment_id, point, reviewed_by, reviewed_at)
  values (p_enrollment, p_point, auth.uid(), now())
  on conflict (enrollment_id, point) do update set reviewed_by = excluded.reviewed_by, reviewed_at = excluded.reviewed_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'approve', 'measurement_review', p_enrollment::text || '/' || p_point, '{}'::jsonb);
end;
$$;


--
-- Name: admin_set_absence_justified(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  update public.instructor_absences set justified = p_justified where id = p_absence;
  if not found then
    raise exception 'سجل الغياب غير موجود' using errcode = '23514';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'instructor_absence_justified', 'instructor_absence', p_absence::text,
          jsonb_build_object('justified', p_justified, 'note', left(btrim(coalesce(p_note, '')), 200)));
end;
$$;


--
-- Name: admin_set_content_setting(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_content_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_key not in ('site.images', 'site.sections') then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, p_value, true, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = true, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;


--
-- Name: admin_set_curriculum_setting(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_curriculum_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  pct integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is distinct from 'curriculum.adaptation' then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'maxPercent') is distinct from 'number' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  pct := (p_value ->> 'maxPercent')::numeric::integer;
  if (p_value ->> 'maxPercent')::numeric <> pct or pct not between 0 and 50 then
    raise exception 'نسبة التكييف من 0 إلى 50.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, jsonb_build_object('maxPercent', pct), false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;


--
-- Name: admin_set_engagement_config(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_engagement_config(p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  goal numeric;
  win numeric;
  lv jsonb;
  prev numeric := -1;
  e jsonb;
  pct numeric;
  gname text := public.engagement_config() ->> 'guideName';
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'weeklyGoal') is distinct from 'number'
     or jsonb_typeof(p_value -> 'windowDays') is distinct from 'number'
     or jsonb_typeof(p_value -> 'levels') is distinct from 'array' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  goal := (p_value ->> 'weeklyGoal')::numeric;
  win := (p_value ->> 'windowDays')::numeric;
  if goal <> trunc(goal) or goal not between 1 and 6 then
    raise exception 'الهدف الأسبوعي من 1 إلى 6.' using errcode = '23514';
  end if;
  if win <> trunc(win) or win not between 1 and 7 then
    raise exception 'مهلة الإجابة من 1 إلى 7 أيام.' using errcode = '23514';
  end if;
  if p_value -> 'guideName' is not null then
    if jsonb_typeof(p_value -> 'guideName') is distinct from 'string'
       or char_length(btrim(p_value ->> 'guideName')) not between 1 and 20 then
      raise exception 'اسم المرشد من 1 إلى 20 حرفًا.' using errcode = '23514';
    end if;
    gname := btrim(p_value ->> 'guideName');
  end if;
  lv := p_value -> 'levels';
  if jsonb_array_length(lv) not between 2 and 10 then
    raise exception 'المستويات من 2 إلى 10.' using errcode = '23514';
  end if;
  for e in select * from jsonb_array_elements(lv) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'name') is distinct from 'string'
       or jsonb_typeof(e -> 'minPercent') is distinct from 'number'
       or char_length(btrim(e ->> 'name')) not between 1 and 40 then
      raise exception 'مستوى غير صالح (الاسم 1–40 حرفًا والنسبة رقم).' using errcode = '23514';
    end if;
    pct := (e ->> 'minPercent')::numeric;
    if pct <> trunc(pct) or pct not between 0 and 100 or pct <= prev then
      raise exception 'نسب المستويات أعداد صحيحة تصاعدية من 0 إلى 100.' using errcode = '23514';
    end if;
    if prev = -1 and pct <> 0 then
      raise exception 'المستوى الأول يبدأ من 0%%.' using errcode = '23514';
    end if;
    prev := pct;
  end loop;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values ('engagement.config',
          jsonb_build_object('weeklyGoal', goal::integer, 'windowDays', win::integer, 'guideName', gname,
            'levels', (select jsonb_agg(jsonb_build_object('name', btrim(x ->> 'name'), 'minPercent', (x ->> 'minPercent')::numeric::integer) order by ord)
                         from jsonb_array_elements(lv) with ordinality t(x, ord))),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'engagement.config', jsonb_build_object('key', 'engagement.config'));
end;
$$;


--
-- Name: admin_set_finance_setting(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_finance_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_public boolean;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;

  if p_key = 'installments.config' then
    v_public := true;
    if jsonb_typeof(p_value -> 'enabled') is distinct from 'boolean'
       or jsonb_typeof(p_value -> 'autoPause') is distinct from 'boolean'
       or jsonb_typeof(p_value -> 'graceDays') is distinct from 'number'
       or jsonb_typeof(p_value -> 'remindDaysBefore') is distinct from 'number'
       or (p_value ->> 'graceDays')::numeric not between 0 and 60
       or (p_value ->> 'remindDaysBefore')::numeric not between 0 and 30
       or (p_value ->> 'graceDays')::numeric <> trunc((p_value ->> 'graceDays')::numeric)
       or (p_value ->> 'remindDaysBefore')::numeric <> trunc((p_value ->> 'remindDaysBefore')::numeric) then
      raise exception 'قيم الأقساط غير صالحة.' using errcode = '23514';
    end if;
  elsif p_key = 'payments.config' then
    v_public := true;
    if (p_value ->> 'provider') not in ('manual', 'xpay')
       or jsonb_typeof(p_value -> 'methods') is distinct from 'array' then
      raise exception 'إعدادات بوابة الدفع غير صالحة.' using errcode = '23514';
    end if;
  elsif p_key = 'finance.costs' then
    v_public := false;
    if jsonb_typeof(p_value -> 'trainerSessionRate') is distinct from 'number'
       or jsonb_typeof(p_value -> 'supervisorSessionRate') is distinct from 'number'
       or (p_value ->> 'trainerSessionRate')::numeric not between 0 and 100000
       or (p_value ->> 'supervisorSessionRate')::numeric not between 0 and 100000 then
      raise exception 'قيم التكلفة غير صالحة.' using errcode = '23514';
    end if;
  else
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, p_value, v_public, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = excluded.is_public,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;


--
-- Name: admin_set_interest_status(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_interest_status(p_interest uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية معالجة الاهتمامات' using errcode = '42501';
  end if;
  if p_status not in ('contacted', 'closed') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;

  select * into r from public.offering_interests where id = p_interest for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status = 'closed' then
    raise exception 'الطلب مغلق بالفعل' using errcode = '23514';
  end if;

  update public.offering_interests
     set status = p_status, handled_by = auth.uid(), handled_at = now()
   where id = p_interest;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'interest_' || p_status, 'offering_interests', p_interest::text,
          jsonb_build_object('offering_id', r.offering_id));
end;
$$;


--
-- Name: admin_set_measurement_enabled(boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_measurement_enabled(p_enabled boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'قيمة غير صالحة.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values ('measurement.config', jsonb_build_object('enabled', p_enabled), false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'measurement.config', jsonb_build_object('enabled', p_enabled));
end;
$$;


--
-- Name: admin_set_measurement_threshold(public.content_domain, public.age_band, numeric, numeric); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_measurement_threshold(p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_low is null or p_high is null or p_low <= 0 or p_low >= p_high or p_high > 100 then
    raise exception 'العتبتان: 0 < الأولى < الثانية ≤ 100.' using errcode = '23514';
  end if;
  insert into public.measurement_thresholds (domain, age_band, low, high, updated_by, updated_at)
  values (p_domain, p_age, p_low, p_high, auth.uid(), now())
  on conflict (domain, age_band) do update
    set low = excluded.low, high = excluded.high, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'measurement_thresholds', p_domain::text || '/' || p_age::text,
          jsonb_build_object('low', p_low, 'high', p_high));
end;
$$;


--
-- Name: admin_set_message_hidden(text, uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  n integer;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'لا تملك صلاحية إدارة الرسائل' using errcode = '42501';
  end if;
  if p_kind = 'coach' then
    update public.coach_messages
       set hidden_at = case when p_hidden then now() else null end,
           hidden_by = case when p_hidden then auth.uid() else null end
     where id = p_id;
  elsif p_kind = 'trainer' then
    update public.trainer_messages
       set hidden_at = case when p_hidden then now() else null end,
           hidden_by = case when p_hidden then auth.uid() else null end
     where id = p_id;
  else
    raise exception 'نوع الرسالة غير صالح' using errcode = '23514';
  end if;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'الرسالة غير موجودة' using errcode = '23514';
  end if;
end;
$$;


--
-- Name: admin_set_points_rule(text, integer, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_points_rule(p_key text, p_points integer, p_active boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_points is null or p_points not between 0 and 500 then
    raise exception 'النقاط من 0 إلى 500.' using errcode = '23514';
  end if;
  update public.points_rules set points = p_points, is_active = coalesce(p_active, is_active), updated_at = now()
   where key = p_key;
  if not found then
    raise exception 'قاعدة نقاط غير معروفة.' using errcode = '23514';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'points_rules', p_key, jsonb_build_object('points', p_points, 'active', p_active));
end;
$$;


--
-- Name: admin_set_policy_setting(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_policy_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  days integer;
  min_age integer;
  doms jsonb;
  clean jsonb;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is null or p_key not in ('sessions.recording', 'privacy.teen') then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'enabled') is distinct from 'boolean' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;

  if p_key = 'sessions.recording' then
    if jsonb_typeof(p_value -> 'retentionDays') is distinct from 'number' then
      raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
    end if;
    days := (p_value ->> 'retentionDays')::numeric::integer;
    if (p_value ->> 'retentionDays')::numeric <> days or days not between 1 and 90 then
      raise exception 'مدة الحفظ من 1 إلى 90 يومًا.' using errcode = '23514';
    end if;
    clean := jsonb_build_object('enabled', (p_value ->> 'enabled')::boolean, 'retentionDays', days);
  else
    if jsonb_typeof(p_value -> 'fromAge') is distinct from 'number' then
      raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
    end if;
    min_age := (p_value ->> 'fromAge')::numeric::integer;
    if (p_value ->> 'fromAge')::numeric <> min_age or min_age not between 10 and 18 then
      raise exception 'العمر من 10 إلى 18 سنة.' using errcode = '23514';
    end if;
    doms := p_value -> 'domains';
    if jsonb_typeof(doms) is distinct from 'array'
       or exists (
         select 1 from jsonb_array_elements(doms) d
          where jsonb_typeof(d) <> 'string'
             or (d #>> '{}') not in ('psychological', 'social', 'religious', 'health', 'personal')) then
      raise exception 'المجالات غير صالحة.' using errcode = '23514';
    end if;
    -- إزالة التكرار وترتيب ثابت
    select coalesce(jsonb_agg(x order by x), '[]'::jsonb) into doms
      from (select distinct d #>> '{}' as x from jsonb_array_elements(doms) d) s;
    clean := jsonb_build_object('enabled', (p_value ->> 'enabled')::boolean, 'fromAge', min_age, 'domains', doms);
  end if;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, clean, true, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = true, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;


--
-- Name: admin_set_quality_setting(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_quality_setting(p_key text, p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  ratio integer;
  first_n integer;
  pct integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is distinct from 'quality.supervision' then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'traineesPerSupervisor') is distinct from 'number'
     or jsonb_typeof(p_value -> 'firstSessionsReviewed') is distinct from 'number'
     or jsonb_typeof(p_value -> 'samplePercent') is distinct from 'number' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  ratio := (p_value ->> 'traineesPerSupervisor')::numeric::integer;
  first_n := (p_value ->> 'firstSessionsReviewed')::numeric::integer;
  pct := (p_value ->> 'samplePercent')::numeric::integer;
  if (p_value ->> 'traineesPerSupervisor')::numeric <> ratio or ratio not between 2 and 30 then
    raise exception 'عدد المدربين لكل مشرف من 2 إلى 30.' using errcode = '23514';
  end if;
  if (p_value ->> 'firstSessionsReviewed')::numeric <> first_n or first_n not between 0 and 10 then
    raise exception 'الجلسات الأولى المراجَعة من 0 إلى 10.' using errcode = '23514';
  end if;
  if (p_value ->> 'samplePercent')::numeric <> pct or pct not between 0 and 100 then
    raise exception 'نسبة العينة من 0 إلى 100.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, jsonb_build_object('traineesPerSupervisor', ratio, 'firstSessionsReviewed', first_n, 'samplePercent', pct),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;


--
-- Name: admin_set_safeguarding_setting(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_safeguarding_setting(p_value jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  officer uuid;
  hours integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'notifyGuardianOnRed') is distinct from 'boolean'
     or jsonb_typeof(p_value -> 'escalationHours') is distinct from 'number'
     or coalesce(jsonb_typeof(p_value -> 'officerId'), '') not in ('string', 'null') then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  hours := (p_value ->> 'escalationHours')::numeric::integer;
  if (p_value ->> 'escalationHours')::numeric <> hours or hours not between 1 and 72 then
    raise exception 'مهلة المتابعة من 1 إلى 72 ساعة.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_value -> 'officerId') = 'string' then
    begin
      officer := (p_value ->> 'officerId')::uuid;
    exception when invalid_text_representation then
      raise exception 'مسؤول الحماية غير صالح.' using errcode = '23514';
    end;
    -- المسؤول إداري فعّال يملك صلاحية البلاغات (وإلا لن يرى ما أُسند إليه).
    if not exists (
      select 1 from public.user_profiles p
        left join public.admin_roles r on r.id = p.admin_role_id
       where p.id = officer and p.archived_at is null and p.suspended_at is null
         and (p.role = 'super_admin'
              or (p.role = 'general_supervisor' and 'canManageIncidents' = any (coalesce(r.permissions, '{}'))))
    ) then
      raise exception 'مسؤول الحماية يجب أن يكون إداريًا فعّالًا يملك صلاحية البلاغات.' using errcode = '23514';
    end if;
  end if;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values ('safeguarding',
          jsonb_build_object('officerId', officer, 'notifyGuardianOnRed', (p_value ->> 'notifyGuardianOnRed')::boolean,
                             'escalationHours', hours),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'safeguarding', jsonb_build_object('key', 'safeguarding'));
end;
$$;


--
-- Name: admin_signup_sources(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_signup_sources(p_days integer DEFAULT 30) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_since timestamptz := now() - make_interval(days => v_days);
  v_paid constant text[] := array['active', 'paused', 'completed'];
begin
  if not public.has_permission('canViewReports') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'days', v_days,
    'signups', (select count(*) from public.user_profiles where role = 'guardian' and created_at >= v_since),
    'tracked', (select count(*) from public.signup_attributions a
                 join public.user_profiles p on p.id = a.user_id
                where p.role = 'guardian' and p.created_at >= v_since),
    'referred', (select count(*) from public.signup_attributions a
                  join public.user_profiles p on p.id = a.user_id
                 where p.role = 'guardian' and p.created_at >= v_since and a.referral_code is not null),
    'rows', coalesce((
      select jsonb_agg(r order by r.signups desc, r.source, r.medium, r.campaign)
      from (
        select coalesce(a.source, '') as source, coalesce(a.medium, '') as medium, coalesce(a.campaign, '') as campaign,
               count(*) as signups,
               count(*) filter (where exists (
                 select 1 from public.enrollments e
                  where e.guardian_id = p.id and e.status::text = any (v_paid))) as paid
        from public.signup_attributions a
        join public.user_profiles p on p.id = a.user_id
        where p.role = 'guardian' and p.created_at >= v_since
        group by 1, 2, 3
        limit 50
      ) r), '[]'::jsonb));
end;
$$;


--
-- Name: admin_unlink_member(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_unlink_member(p_member uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  reason_clean text := btrim(coalesce(p_reason, ''));
  c            public.child_profiles;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية فك الربط' using errcode = '42501';
  end if;
  if char_length(reason_clean) not between 3 and 300 then
    raise exception 'اكتب سبب فك الربط (3–300 حرفًا)' using errcode = '23514';
  end if;

  select * into c from public.child_profiles
   where account_profile_id = p_member and archived_at is null;
  if c.id is null then
    raise exception 'هذا الحساب غير مرتبط بولي أمر' using errcode = '23514';
  end if;
  if c.guardian_id = p_member then
    raise exception 'هذا مسار مستقل، لا فك ربط له' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.enrollments e
     where e.child_id = c.id
       and e.status in ('pending_payment', 'awaiting_verification', 'active', 'paused')
  ) then
    raise exception 'يوجد اشتراك جارٍ لهذا الحساب. أنهِه أو ألغِه أولًا.' using errcode = '23514';
  end if;

  update public.child_profiles
     set account_profile_id = null, archived_at = now()
   where id = c.id;

  insert into public.notifications (recipient_id, title, message, link)
  values (p_member, 'فُكّ ربط حسابك بولي أمرك',
          'يمكنك إنشاء كود جديد وربط حسابك من صفحتك.', '/member'),
         (c.guardian_id, 'فُكّ ربط حساب ابنك',
          'فكّت الإدارة ربط حساب ' || c.full_name || ' بحسابك. للتواصل مع الدعم إن كان ذلك غير متوقع.', '/account');

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'member_unlinked', 'child_profile', c.id::text,
          jsonb_build_object('member_id', p_member, 'guardian_id', c.guardian_id, 'reason', reason_clean));
end;
$$;


--
-- Name: admin_update_intro_session(uuid, text, uuid, timestamp with time zone, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_update_intro_session(p_request uuid, p_status text, p_instructor uuid DEFAULT NULL::uuid, p_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_url text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  ins record;
  child_name text;
  url_clean text := nullif(btrim(coalesce(p_url, '')), '');
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية إدارة الجلسات التعريفية' using errcode = '42501';
  end if;
  if p_status not in ('scheduled', 'cancelled') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;

  select * into r from public.intro_sessions where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status not in ('new', 'scheduled') then
    raise exception 'الطلب منتهٍ ولا يُعدَّل' using errcode = '23514';
  end if;

  select full_name into child_name from public.child_profiles where id = r.child_id;

  if p_status = 'scheduled' then
    if p_instructor is null or p_at is null then
      raise exception 'حدّد المدرب والموعد' using errcode = '23514';
    end if;
    if p_at <= now() then
      raise exception 'الموعد يجب أن يكون في المستقبل' using errcode = '23514';
    end if;
    select * into ins from public.instructors where id = p_instructor;
    if not found or ins.status <> 'active' then
      raise exception 'اختر مدربًا نشطًا' using errcode = '23514';
    end if;
    if url_clean is not null and url_clean !~ '^https://' then
      raise exception 'رابط الجلسة يجب أن يبدأ بـ https://' using errcode = '23514';
    end if;

    update public.intro_sessions
       set status = 'scheduled', instructor_id = p_instructor, scheduled_at = p_at,
           meeting_url = url_clean, handled_by = auth.uid()
     where id = p_request;

    perform public.notify_user(r.guardian_id, 'حُدّد موعد الجلسة التعريفية',
      'جلسة ' || coalesce(child_name, 'ابنك') || ' التعريفية المجانية. التفاصيل في صفحة «الجلسة التعريفية».',
      '/account/intake/' || r.child_id::text);
    perform public.notify_user(ins.user_id, 'جلسة تعريفية جديدة مسندة إليك',
      'جلسة تعريفية مع ' || coalesce(child_name, 'طفل') || '. راجع استبيان ولي الأمر قبلها.',
      '/instructor/intro');
  else
    update public.intro_sessions
       set status = 'cancelled', handled_by = auth.uid()
     where id = p_request;
    perform public.notify_user(r.guardian_id, 'أُلغي طلب الجلسة التعريفية',
      'يمكنك تقديم طلب جديد متى شئت.', '/account/intake/' || r.child_id::text);
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'intro_session_' || p_status, 'intro_sessions', p_request::text,
          jsonb_build_object('child_id', r.child_id, 'instructor_id', p_instructor));
end;
$$;


--
-- Name: admin_update_measurement_item(uuid, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i public.measurement_items;
  b text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select * into i from public.measurement_items where id = p_id;
  if not found then
    raise exception 'البند غير موجود.' using errcode = '23514';
  end if;
  if i.status <> 'draft' then
    raise exception 'البند المعتمد لا يُعدَّل (لئلا تتغير مقارنة القياسات).' using errcode = '23514';
  end if;
  if char_length(b) < 3 or char_length(b) > 300 then
    raise exception 'نص البند من 3 إلى 300 حرف.' using errcode = '23514';
  end if;
  update public.measurement_items set body = b, reverse = coalesce(p_reverse, false), updated_at = now() where id = p_id;
end;
$$;


--
-- Name: admin_update_workshop_session(uuid, timestamp with time zone, integer, integer, numeric, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_update_workshop_session(p_id uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_workshop_bookings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_workshop_bookings() RETURNS TABLE(booking_id uuid, session_id uuid, offering_title text, starts_at timestamp with time zone, status text, amount numeric, payment_method text, receipt_path text, hold_expires_at timestamp with time zone, created_at timestamp with time zone, guardian_name text, guardian_phone text, child_name text, cancelled_reason text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_workshop_hosts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_workshop_hosts() RETURNS TABLE(id uuid, full_name text, role text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_workshop_sessions(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_workshop_sessions() RETURNS TABLE(id uuid, offering_id uuid, starts_at timestamp with time zone, duration_minutes integer, capacity integer, seats_taken integer, awaiting_review integer, price_egp numeric, host_id uuid, host_name text, guest_name text, guest_bio text, status text, cancelled_reason text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: after_activity_done(uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.after_activity_done(p_child uuid, p_date date) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  goal integer := (public.engagement_config() ->> 'weeklyGoal')::integer;
  ws date := public.cairo_week_start(p_date);
  done_n integer;
  pts integer := 0;
begin
  select count(*) into done_n from public.daily_activities
   where child_id = p_child and status = 'done' and assigned_for between ws and ws + 6;
  if done_n >= goal then
    pts := public.grant_points(p_child, 'weekly_goal_met', 'weekly_goal_met', ws::text, 'تحقيق الهدف الأسبوعي');
  end if;
  perform public.evaluate_badges(p_child);
  return pts > 0;
end;
$$;


--
-- Name: age_band_for(date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.age_band_for(birth date, on_date date DEFAULT CURRENT_DATE) RETURNS public.age_band
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  select case
    when birth is null then null
    when date_part('year', age(on_date, birth)) between 6 and 9  then '6-9'::public.age_band
    when date_part('year', age(on_date, birth)) between 10 and 12 then '10-12'::public.age_band
    when date_part('year', age(on_date, birth)) between 13 and 15 then '13-15'::public.age_band
    when date_part('year', age(on_date, birth)) between 16 and 18 then '16-18'::public.age_band
    else null
  end
$$;


--
-- Name: apply_instructor_absence(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.apply_instructor_absence(p_session uuid, p_kind text, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s        public.sessions;
  e        public.enrollments;
  ins      public.instructors;
  orig     timestamptz;
  weeks    integer;
  shift    interval;
  just     boolean := (p_kind = 'notice');
  unjust   integer;
  conflict boolean;
  when_txt text;
  acct     uuid;
begin
  select * into s from public.sessions where id = p_session for update;
  select * into e from public.enrollments where id = s.enrollment_id;
  select * into ins from public.instructors where id = s.instructor_id;
  select account_profile_id into acct from public.child_profiles where id = e.child_id;
  orig := s.scheduled_at;
  weeks := greatest(1, ceil(extract(epoch from (now() + interval '24 hours' - orig)) / 604800.0)::integer);
  shift := weeks * interval '7 days';
  when_txt := to_char(orig at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI');

  insert into public.instructor_absences (instructor_id, session_id, original_scheduled_at, kind, justified, reason, recorded_by)
  values (s.instructor_id, s.id, orig, p_kind, just, p_reason, auth.uid());

  -- طلبات تغيير الموعد المعلّقة تصبح قديمة بعد التأجيل.
  update public.session_change_requests set status = 'cancelled'
   where status = 'pending'
     and session_id in (select id from public.sessions
                         where enrollment_id = s.enrollment_id and position >= s.position);

  update public.sessions set scheduled_at = scheduled_at + shift
   where enrollment_id = s.enrollment_id and position >= s.position
     and status in ('pending', 'scheduled', 'confirmed') and scheduled_at is not null;

  select exists (
    select 1
      from public.sessions a
      join public.sessions o on o.instructor_id = a.instructor_id and o.enrollment_id <> a.enrollment_id
       and o.status in ('pending', 'scheduled', 'confirmed') and o.scheduled_at is not null
       and abs(extract(epoch from (o.scheduled_at - a.scheduled_at))) < 2400
     where a.enrollment_id = s.enrollment_id and a.position >= s.position
       and a.status in ('pending', 'scheduled', 'confirmed') and a.scheduled_at is not null
  ) into conflict;

  perform public.notify_user(e.guardian_id, 'تأجيل جلسة بسبب المدرب',
    'تعذّر على المدرب حضور جلسة ' || when_txt || '. أُجّلت هذه الجلسة وما بعدها دون أن تخسر أيًّا منها، وموعدها الجديد في صفحة الجلسات.',
    '/account/sessions');
  if acct is not null and acct <> e.guardian_id then
    perform public.notify_user(acct, 'تأجيل جلسة',
      'تأجّلت جلستك ' || when_txt || ' لظرف عند المدرب. موعدها الجديد في صفحة الجلسات.', '/account/sessions');
  end if;
  if conflict then
    perform public.notify_staff('canManageEnrollments', 'تعارض بعد تأجيل جلسات مدرب',
      'أُجّلت جلسات اشتراك بسبب غياب مدرب وتتعارض مع جلسة أخرى له؛ راجع المواعيد.', '/admin/enrollments');
  end if;

  select count(*) into unjust from public.instructor_absences
   where instructor_id = s.instructor_id and not justified
     and date_trunc('month', original_scheduled_at at time zone 'Africa/Cairo') = date_trunc('month', orig at time zone 'Africa/Cairo');
  if not just and unjust >= 2 then
    perform public.notify_staff('canReviewQuality', 'غياب مدرب غير مبرَّر',
      'المدرب «' || ins.display_name || '» لديه ' || unjust || ' غياب غير مبرَّر هذا الشهر ويحتاج مراجعة مشرف.', '/admin/quality');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'instructor_absence', 'instructor', s.instructor_id::text,
          jsonb_build_object('kind', p_kind, 'justified', just, 'weeksShifted', weeks));
end;
$$;


--
-- Name: assign_daily_activity(uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_daily_activity(p_enrollment uuid, p_date date) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  prog record;
  cur record;
  cur_ps record;
  nxt record;
  d_end timestamptz;
  off integer;
  slot text;
  picked uuid;
  ca uuid;
  act uuid;
  v_title text;
  v_body text;
begin
  select en.*, pl.program_id into e
    from public.enrollments en join public.program_plans pl on pl.id = en.plan_id
   where en.id = p_enrollment and en.status = 'active';
  if not found then
    return null;
  end if;
  if exists (select 1 from public.daily_activities where child_id = e.child_id and assigned_for = p_date)
     or exists (select 1 from public.challenge_assignments where child_id = e.child_id and assigned_for = p_date) then
    return null;
  end if;
  select * into prog from public.programs where id = e.program_id;

  -- الجلسة الحالية: آخر جلسة غير ملغاة موعدها قبل نهاية اليوم. لا جلسة بعد = لا نشاط.
  d_end := ((p_date + 1) + time '00:00') at time zone 'Africa/Cairo';
  select s.* into cur from public.sessions s
   where s.enrollment_id = e.id and s.status <> 'cancelled' and s.scheduled_at is not null and s.scheduled_at < d_end
   order by s.scheduled_at desc limit 1;
  if not found then
    return null;
  end if;
  select * into cur_ps from public.program_sessions where id = cur.program_session_id;

  off := p_date - (cur.scheduled_at at time zone 'Africa/Cairo')::date;
  slot := case off
            when 1 then 'challenge' when 2 then 'challenge' when 3 then 'mission'
            when 4 then 'challenge' when 5 then 'review' when 6 then 'preview'
            when 7 then 'challenge' else null end;
  if slot is null then
    return null;
  end if;

  if slot = 'mission' then
    select ei.body into v_body from public.engagement_items ei
     where ei.kind = 'mission' and ei.program_session_id = cur_ps.id and ei.status = 'published';
    v_body := coalesce(v_body, nullif(btrim(cur_ps.applied_challenge), ''));
    v_title := 'مهمة تطبيق';
    if v_body is null then
      slot := 'challenge';
    end if;
  elsif slot = 'preview' then
    select ps.* into nxt from public.sessions s2 join public.program_sessions ps on ps.id = s2.program_session_id
     where s2.enrollment_id = e.id and s2.position = cur.position + 1;
    if found then
      select ei.body into v_body from public.engagement_items ei
       where ei.kind = 'preview' and ei.program_session_id = nxt.id and ei.status = 'published';
      v_body := coalesce(v_body, format('جلستك القادمة بعنوان «%s». فكّر قبلها: ما الذي تعرفه أو تتوقعه عن هذا الموضوع؟', nxt.title));
      v_title := 'تمهيد للجلسة القادمة';
    else
      slot := 'challenge';
    end if;
  end if;

  if slot in ('challenge', 'review') then
    picked := public.pick_challenge_item(e.child_id, prog.age_band, prog.domains, cur_ps.id, cur_ps.position, slot = 'review');
    if picked is null then
      return null;
    end if;
    insert into public.challenge_assignments (child_id, enrollment_id, item_id, assigned_for)
    values (e.child_id, e.id, picked, p_date)
    on conflict (child_id, assigned_for) do nothing
    returning id into ca;
    if ca is null then
      return null;
    end if;
    v_title := case slot when 'review' then 'مراجعة' else 'تحدي اليوم' end;
  end if;

  insert into public.daily_activities (child_id, enrollment_id, assigned_for, slot, program_session_id, challenge_assignment_id, title, body)
  values (e.child_id, e.id, p_date, slot, cur_ps.id, ca, v_title, v_body)
  on conflict (child_id, assigned_for) do nothing
  returning id into act;
  return act;
end;
$$;


--
-- Name: assign_daily_challenge(uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_daily_challenge(p_enrollment uuid, p_date date) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  prog record;
  cur_ps uuid;
  cur_pos integer;
  d_end timestamptz;
  picked uuid;
  new_id uuid;
begin
  select en.*, pl.program_id into e
    from public.enrollments en join public.program_plans pl on pl.id = en.plan_id
   where en.id = p_enrollment and en.status = 'active';
  if not found then
    return null;
  end if;
  if exists (select 1 from public.challenge_assignments where child_id = e.child_id and assigned_for = p_date) then
    return null;
  end if;
  select * into prog from public.programs where id = e.program_id;

  -- جلسة المنهج الحالية: آخر جلسة موعدها قبل نهاية اليوم المستهدف، وإلا الأولى
  d_end := ((p_date + 1) + time '00:00') at time zone 'Africa/Cairo';
  select s.program_session_id into cur_ps
    from public.sessions s
   where s.enrollment_id = e.id and s.status <> 'cancelled' and s.scheduled_at is not null and s.scheduled_at < d_end
   order by s.scheduled_at desc limit 1;
  if cur_ps is null then
    select s.program_session_id into cur_ps from public.sessions s
     where s.enrollment_id = e.id and s.position = 1;
  end if;
  select ps.position into cur_pos from public.program_sessions ps where ps.id = cur_ps;

  select i.id into picked
    from public.challenge_items i
    left join public.program_sessions ips on ips.id = i.program_session_id
   where i.status = 'published'
     and i.age_band = prog.age_band
     and i.domain = any (prog.domains)
     and not exists (select 1 from public.challenge_assignments a where a.child_id = e.child_id and a.item_id = i.id)
   order by (i.program_session_id is not distinct from cur_ps) desc,
            case when ips.position is null then 1 when ips.position <= coalesce(cur_pos, 0) then 0 else 2 end,
            abs(coalesce(ips.position, coalesce(cur_pos, 0)) - coalesce(cur_pos, 0)),
            i.difficulty, i.created_at, i.id
   limit 1;
  if picked is null then
    return null;
  end if;

  insert into public.challenge_assignments (child_id, enrollment_id, item_id, assigned_for)
  values (e.child_id, e.id, picked, p_date)
  on conflict (child_id, assigned_for) do nothing
  returning id into new_id;
  return new_id;
end;
$$;


--
-- Name: cairo_today(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cairo_today() RETURNS date
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  select (now() at time zone 'Africa/Cairo')::date
$$;


--
-- Name: assign_daily_challenges(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_daily_challenges(p_date date DEFAULT public.cairo_today()) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  n integer := 0;
  weekly boolean := public.engagement_open();
begin
  for r in select id from public.enrollments where status = 'active' loop
    if weekly then
      if public.assign_daily_activity(r.id, p_date) is not null then n := n + 1; end if;
    else
      if public.assign_daily_challenge(r.id, p_date) is not null then n := n + 1; end if;
    end if;
  end loop;
  return n;
end;
$$;


--
-- Name: assign_instructor(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assign_instructor(p_enrollment uuid, p_instructor uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  i record;
begin
  if not public.has_permission('canManageEnrollments') then
    raise exception 'ليس لديك صلاحية تعيين المدربين' using errcode = '42501';
  end if;

  select * into e from public.enrollments where id = p_enrollment for update;
  if not found or e.status is distinct from 'active' then
    raise exception 'الاشتراك غير نشط' using errcode = '23514';
  end if;

  select * into i from public.instructors where id = p_instructor;
  if not found or not coalesce(public.instructor_accredited_for_plan(p_instructor, e.plan_id), false) then
    raise exception 'المدرب غير نشط أو غير معتمد لمجالات هذا البرنامج وفئته العمرية' using errcode = '23514';
  end if;

  update public.enrollments set instructor_id = p_instructor where id = p_enrollment;

  update public.sessions
     set instructor_id = p_instructor,
         status = case when status = 'pending' then 'scheduled'::public.session_status else status end
   where enrollment_id = p_enrollment
     and status in ('pending', 'scheduled', 'confirmed', 'unscheduled');

  perform public.notify_user(i.user_id, 'تعيين جديد',
    'تم تعيينك لمتابعة طفل جديد. ستجد جلساته في لوحتك.', '/instructor');
  perform public.notify_user(e.guardian_id, 'تم تعيين المدرب',
    'عُيّن مدرب لابنك. ستجد مواعيد الجلسات في لوحتك.', '/account');
end;
$$;


--
-- Name: attr_clean(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.attr_clean(p text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  select nullif(left(regexp_replace(lower(btrim(coalesce(p, ''))), '[^a-z0-9_.-]', '', 'g'), 64), '');
$$;


--
-- Name: audit_column_changes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.audit_column_changes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  col text;
  old_j jsonb := to_jsonb(old);
  new_j jsonb := to_jsonb(new);
  changes jsonb := '{}'::jsonb;
begin
  if auth.uid() is null then
    return new;
  end if;

  foreach col in array tg_argv loop
    if old_j -> col is distinct from new_j -> col then
      changes := changes || jsonb_build_object(col, jsonb_build_object('from', old_j -> col, 'to', new_j -> col));
    end if;
  end loop;

  if changes <> '{}'::jsonb then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'update', tg_table_name, new_j ->> 'id', jsonb_build_object('changes', changes));
  end if;
  return new;
end;
$$;


--
-- Name: audit_recording_event(text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.audit_recording_event(p_action text, p_session uuid, p_recording text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_action = 'recording_opened' then
    if not public.has_permission('canManageIncidents') then
      raise exception 'مشاهدة التسجيلات لمن يملك صلاحية البلاغات.' using errcode = '42501';
    end if;
  elsif p_action in ('recording_deleted', 'recordings_purged_manual') then
    if not public.is_super_admin() then
      raise exception 'حذف التسجيلات لمدير النظام وحده.' using errcode = '42501';
    end if;
  else
    raise exception 'إجراء غير معروف.' using errcode = '23514';
  end if;
  if p_recording is null or char_length(p_recording) not between 1 and 2000 then
    raise exception 'رقم التسجيل غير صالح.' using errcode = '23514';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, 'sessions', p_session::text, jsonb_build_object('recording', p_recording));
end;
$$;


--
-- Name: available_installment_schemes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.available_installment_schemes() RETURNS TABLE(id uuid, name text, percents numeric[], interval_days integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select s.id, s.name, s.percents::numeric[], s.interval_days
    from public.installment_schemes s
   where s.is_active and (public.installments_config() ->> 'enabled')::boolean
   order by s.sort_order, cardinality(s.percents), s.name;
$$;


--
-- Name: balance_program_session_order(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.balance_program_session_order(p_program uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_pattern public.content_domain[] := array[
    'psychological','social','religious','health','personal',
    'psychological','social','religious','health','personal',
    'psychological','social'
  ]::public.content_domain[];
  v_total int;
  v_expected int;
begin
  select count(*) into v_total from public.program_sessions where program_id = p_program;
  -- التوزيع 3:3:2:2:2 يستلزم عددًا من مضاعفات 12، ومحاور بالنسبة نفسها.
  if v_total = 0 or v_total % 12 <> 0 then
    raise exception 'عدد الجلسات % لا يقبل التوزيع 3:3:2:2:2', v_total;
  end if;
  select count(*) into v_expected from (
    select domain from public.program_sessions where program_id = p_program
    group by domain
    having count(*) = v_total / 12 * case domain
      when 'psychological' then 3 when 'social' then 3 else 2 end
  ) ok;
  if v_expected <> 5 then
    raise exception 'توزيع المحاور الحالي لا يطابق 3:3:2:2:2';
  end if;

  create temporary table _new_pos on commit drop as
  with ranked as (
    select id, domain,
           row_number() over (partition by domain order by position) - 1 as k
    from public.program_sessions where program_id = p_program
  ), per_block as (
    select case domain when 'psychological' then 3 when 'social' then 3 else 2 end as n, *
    from ranked
  ), slots as (
    -- مواضع المحور داخل القالب (1..12) بترتيب ظهوره
    select domain, array_agg(i order by i) as pos
    from generate_subscripts(v_pattern, 1) i, lateral (select v_pattern[i] as domain) d
    group by domain
  )
  select b.id, ((b.k / b.n) * 12 + s.pos[(b.k % b.n) + 1])::int as new_position
  from per_block b join slots s using (domain);

  -- UNIQUE(program_id, position) غير مؤجَّل: مرحلتان لتفادي التصادم أثناء النقل.
  update public.program_sessions set position = position + 1000 where program_id = p_program;
  update public.program_sessions s set position = n.new_position
  from _new_pos n where n.id = s.id;
end $$;


--
-- Name: book_workshop(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.book_workshop(p_session uuid, p_child uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: cairo_week_start(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cairo_week_start(p_date date) RETURNS date
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public', 'pg_temp'
    AS $$
  select p_date - ((extract(dow from p_date)::int + 1) % 7)
$$;


--
-- Name: can_answer_for_child(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_answer_for_child(p_child uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.child_profiles c
    where c.id = p_child and (c.guardian_id = auth.uid() or c.account_profile_id = auth.uid())
  )
$$;


--
-- Name: cancel_purchase_request(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_purchase_request(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: cancel_session_change(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_session_change(p_request uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.session_change_requests
     set status = 'cancelled'
   where id = p_request and requester_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'الطلب غير موجود أو لا يمكن إلغاؤه' using errcode = '42501';
  end if;
end;
$$;


--
-- Name: cancel_session_swap(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_session_swap(p_request uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  me uuid := public.my_instructor_id();
  r  public.session_swap_requests;
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;
  select * into r from public.session_swap_requests where id = p_request for update;
  if not found or r.instructor_id <> me then
    raise exception 'الطلب غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    raise exception 'الطلب ليس معلّقًا' using errcode = '23514';
  end if;
  update public.session_swap_requests set status = 'cancelled', decided_at = now() where id = p_request;
end;
$$;


--
-- Name: cancel_workshop_booking(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_workshop_booking(p_booking uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: challenge_items_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.challenge_items_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  k record;
  ids text[];
  n int;
begin
  if new.status = 'published' then
    select * into k from public.challenge_answer_keys where item_id = new.id;
    if not found then
      raise exception 'لا يمكن نشر تحدٍّ بلا مفتاح إجابة' using errcode = '23514';
    end if;

    select array_agg(o ->> 'id'), count(*) into ids, n from jsonb_array_elements(new.options) o;
    if n is null or n < 2 then
      raise exception 'التحدي يحتاج خيارين على الأقل' using errcode = '23514';
    end if;
    if (select count(distinct x) from unnest(ids) x) <> n or exists (select 1 from unnest(ids) x where x is null or x = '') then
      raise exception 'معرّفات الخيارات يجب أن تكون فريدة وغير فارغة' using errcode = '23514';
    end if;

    if new.type = 'sequence' then
      if jsonb_typeof(k.correct -> 'order') is distinct from 'array'
         or (select array_agg(v order by v) from jsonb_array_elements_text(k.correct -> 'order') v) is distinct from (select array_agg(x order by x) from unnest(ids) x) then
        raise exception 'ترتيب الإجابة يجب أن يضم كل الخيارات مرة واحدة' using errcode = '23514';
      end if;
    else
      if not ((k.correct ->> 'choice') = any (ids)) then
        raise exception 'الإجابة الصحيحة يجب أن تكون أحد الخيارات' using errcode = '23514';
      end if;
    end if;
  end if;

  -- مادة منشورة لا يُغيَّر نصها/خياراتها (تغيير = نسخة جديدة) كي لا تتناقض الإجابات القديمة.
  if tg_op = 'UPDATE' and old.status = 'published'
     and (new.prompt is distinct from old.prompt or new.options is distinct from old.options or new.type is distinct from old.type)
     and exists (select 1 from public.challenge_assignments a where a.item_id = old.id) then
    raise exception 'لا يمكن تعديل تحدٍّ سبق إسناده؛ أنشئ نسخة جديدة' using errcode = '23514';
  end if;

  return new;
end;
$$;


--
-- Name: child_passport(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.child_passport(p_child uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  cfg jsonb := public.engagement_config();
  plan_n integer;
  stamps integer;
  by_dom jsonb;
  pct integer;
  lv jsonb;
  cur_idx integer := 0;
  cur_name text;
  nxt jsonb;
  i integer;
begin
  if auth.uid() is null or not (
       public.can_answer_for_child(p_child)
       or public.is_admin()
       or exists (select 1 from public.enrollments e where e.child_id = p_child and public.instructor_can_see_enrollment(e.id))
     ) then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select pl.sessions_count into plan_n
    from public.enrollments e join public.program_plans pl on pl.id = e.plan_id
   where e.child_id = p_child and e.status in ('active', 'completed')
   order by e.created_at desc limit 1;

  with st as (
    select ps.domain::text as domain
      from public.points_ledger pl
      join public.sessions s on s.id::text = pl.source_id
      join public.program_sessions ps on ps.id = s.program_session_id
     where pl.child_id = p_child and pl.source_type = 'session_completed'
       and exists (select 1 from public.daily_activities a
                    where a.child_id = p_child and a.program_session_id = s.program_session_id and a.status = 'done')
  )
  select (select count(*) from st)::integer,
         coalesce((select jsonb_agg(jsonb_build_object('domain', domain, 'stamps', n) order by domain)
                     from (select domain, count(*)::integer as n from st group by domain) d), '[]'::jsonb)
    into stamps, by_dom;

  pct := case when coalesce(plan_n, 0) <= 0 then 0 else least(100, (stamps * 100) / plan_n) end;
  lv := cfg -> 'levels';
  for i in 0 .. jsonb_array_length(lv) - 1 loop
    if (lv -> i ->> 'minPercent')::integer <= pct then
      cur_idx := i;
    end if;
  end loop;
  cur_name := lv -> cur_idx ->> 'name';
  if cur_idx + 1 < jsonb_array_length(lv) then
    nxt := lv -> (cur_idx + 1);
  end if;

  return jsonb_build_object(
    'stamps', stamps,
    'plan_sessions', coalesce(plan_n, 0),
    'percent', pct,
    'by_domain', by_dom,
    'level', jsonb_build_object('index', cur_idx + 1, 'of', jsonb_array_length(lv), 'name', cur_name),
    'next_level', case when nxt is null then null
                       else jsonb_build_object('name', nxt ->> 'name', 'min_percent', (nxt ->> 'minPercent')::integer) end
  );
end;
$$;


--
-- Name: child_points(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.child_points(p_child uuid) RETURNS integer
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  select coalesce(sum(points), 0)::integer from public.points_ledger where child_id = p_child
$$;


--
-- Name: child_profiles_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.child_profiles_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  guardian_role public.user_role;
  guardian_bd   date;
  account_role  public.user_role;
  link_ok       boolean := coalesce(current_setting('raed.member_link', true), '') = 'on';
  self_managed  boolean;
begin
  new.updated_at := now();

  select role, birth_date into guardian_role, guardian_bd from public.user_profiles where id = new.guardian_id;
  self_managed := new.guardian_id is not distinct from new.account_profile_id;
  if guardian_role is distinct from 'guardian'
     and not (self_managed and public.acts_as_guardian_role(guardian_role, guardian_bd)) then
    raise exception 'صاحب ملف الطفل يجب أن يكون ولي أمر' using errcode = '23514';
  end if;

  if new.account_profile_id is not null then
    select role into account_role from public.user_profiles where id = new.account_profile_id;
    if account_role is null or account_role not in ('student', 'member') then
      raise exception 'حساب الطفل يجب أن يكون بدور student أو member' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE' and auth.uid() is not null and not link_ok
     and new.account_profile_id is distinct from old.account_profile_id
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null and not link_ok
     and new.account_profile_id is not null
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;

  return new;
end;
$$;


--
-- Name: child_progress(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.child_progress(p_child uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  today date := public.cairo_today();
  week0 date := public.cairo_week_start(public.cairo_today());
  e record;
  viewer_is_child boolean;
  streak integer := 0;
  d date;
  res jsonb;
begin
  if not (p_child = any (public.my_child_ids()) or public.instructor_can_see_child(p_child) or public.is_admin()) then
    raise exception 'لا تملك صلاحية عرض هذا التقدّم' using errcode = '42501';
  end if;

  viewer_is_child := exists (select 1 from public.child_profiles c where c.id = p_child and c.account_profile_id = auth.uid());

  select en.id, en.status, en.started_at, pp.name as plan_name, pp.sessions_count into e
    from public.enrollments en join public.program_plans pp on pp.id = en.plan_id
   where en.child_id = p_child and en.status in ('active', 'paused', 'completed')
   order by (en.status = 'active') desc, en.created_at desc
   limit 1;

  -- سلسلة أيام التحدي المتتالية (من اليوم، أو من أمس إن لم يُجب اليوم بعد)
  d := today;
  if not exists (select 1 from public.challenge_assignments a where a.child_id = p_child and a.assigned_for = d and a.status = 'answered') then
    d := today - 1;
  end if;
  while streak < 400 and exists (select 1 from public.challenge_assignments a where a.child_id = p_child and a.assigned_for = d and a.status = 'answered') loop
    streak := streak + 1;
    d := d - 1;
  end loop;

  res := jsonb_build_object(
    'enrollment', case when e.id is null then null else jsonb_build_object(
      'id', e.id, 'status', e.status, 'plan_name', e.plan_name, 'started_at', e.started_at,
      'sessions_planned', e.sessions_count,
      'sessions_completed', (select count(*) from public.sessions s where s.enrollment_id = e.id and s.status = 'completed'),
      'sessions_upcoming', (select count(*) from public.sessions s where s.enrollment_id = e.id and s.status in ('pending', 'scheduled', 'confirmed'))
    ) end,
    'domains', case when e.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('domain', x.domain, 'total', x.total, 'completed', x.completed) order by x.domain)
        from (
          select ps.domain, count(*) as total, count(*) filter (where s.status = 'completed') as completed
            from public.sessions s join public.program_sessions ps on ps.id = s.program_session_id
           where s.enrollment_id = e.id and s.status <> 'cancelled'
           group by ps.domain
        ) x), '[]'::jsonb) end,
    'challenges', jsonb_build_object(
      'answered', (select count(*) from public.challenge_assignments a where a.child_id = p_child and a.status = 'answered'),
      'correct', (select count(*) from public.challenge_assignments a
                   where a.child_id = p_child and a.is_correct
                     and not public.guardian_blocked_from_answer(p_child, a.item_id)),
      'streak', streak,
      'weeks', (
        select jsonb_agg(jsonb_build_object(
                 'week_start', w.ws,
                 'answered', (select count(*) from public.challenge_assignments a
                               where a.child_id = p_child and a.status = 'answered' and a.assigned_for between w.ws and w.ws + 6),
                 'points', coalesce((select sum(l.points) from public.points_ledger l
                               where l.child_id = p_child and (l.created_at at time zone 'Africa/Cairo')::date between w.ws and w.ws + 6), 0)
               ) order by w.ws)
          from (select (week0 - 7 * g)::date as ws from generate_series(0, 7) g) w)
    ),
    'points_total', public.child_points(p_child),
    'badges', jsonb_build_object(
      'earned', (select count(*) from public.child_badges cb where cb.child_id = p_child),
      'available', (select count(*) from public.badges b where b.is_active)
    )
  );

  if not viewer_is_child and e.id is not null then
    res := res || jsonb_build_object('review', (
      select jsonb_build_object(
        'present', count(*) filter (where r.attendance = 'present'),
        'absent', count(*) filter (where r.attendance = 'absent'),
        'objectives_met', count(*) filter (where r.objectives_met = 'met'),
        'objectives_partial', count(*) filter (where r.objectives_met = 'partial'),
        'objectives_not_met', count(*) filter (where r.objectives_met = 'not_met'),
        'participation_avg', round(avg(r.participation)::numeric, 2)
      )
      from public.sessions s join public.session_reports r on r.session_id = s.id
      where s.enrollment_id = e.id));
  end if;

  return res;
end;
$$;


--
-- Name: complete_daily_activity(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_daily_activity(p_activity uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  a record;
  today date := public.cairo_today();
  win integer := (public.engagement_config() ->> 'windowDays')::integer;
  pts integer;
  goal_met boolean;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into a from public.daily_activities where id = p_activity for update;
  if not found or not public.can_answer_for_child(a.child_id) then
    raise exception 'هذا النشاط غير متاح لك' using errcode = '42501';
  end if;
  if a.slot not in ('mission', 'preview') then
    raise exception 'هذا النشاط يُنجَز بالإجابة عن التحدي' using errcode = '23514';
  end if;
  if a.status = 'done' then
    raise exception 'أتممت هذا النشاط من قبل' using errcode = '23514';
  end if;
  if a.assigned_for > today or a.assigned_for < today - (win - 1) then
    raise exception 'انتهى وقت هذا النشاط' using errcode = '23514';
  end if;

  update public.daily_activities set status = 'done', completed_at = now() where id = a.id;
  pts := public.grant_points(a.child_id, a.slot || '_done', a.slot || '_done', a.id::text,
                             case a.slot when 'mission' then 'إتمام مهمة التطبيق' else 'إتمام التمهيد' end);
  goal_met := public.after_activity_done(a.child_id, a.assigned_for);

  return jsonb_build_object(
    'points_awarded', pts,
    'weekly_goal_met', goal_met,
    'total_points', (select coalesce(sum(points), 0) from public.points_ledger where child_id = a.child_id)
  );
end;
$$;


--
-- Name: contains_contact_info(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.contains_contact_info(p_text text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $_$
  select
    p_text ~* '(@|https?:|www\.|\.(com|net|org|info|me|io|app|link|ly)([^a-z]|$))'
    or p_text ~ '[0-9٠-٩۰-۹]{9,}'
    or p_text ~ '([0-9٠-٩۰-۹][ \-\.\(\)]*){11,}'
    or p_text ~* '(whats\s*app|telegram|snap\s*chat|instagram|facebook|messenger|واتس|وتس|تيليجرام|تليجرام|تلجرام|سناب|انستجرام|انستا|إنستجرام|فيسبوك|فيس بوك)'
$_$;


--
-- Name: create_member_link_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_member_link_code() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid       uuid := auth.uid();
  alphabet  constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes     bytea;
  new_code  text;
  attempts  int := 0;
  expires   timestamptz := now() + interval '7 days';
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = uid and p.role = 'member' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الكود لحساب «مستخدم» فقط' using errcode = '42501';
  end if;

  if exists (select 1 from public.child_profiles c where c.account_profile_id = uid and c.archived_at is null) then
    raise exception 'حسابك مرتبط بولي أمر بالفعل' using errcode = '23514';
  end if;

  delete from public.member_link_codes where member_id = uid and used_at is null;

  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    new_code := '';
    for i in 0..7 loop
      new_code := new_code || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
    end loop;
    begin
      insert into public.member_link_codes (member_id, code, expires_at) values (uid, new_code, expires);
      exit;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts > 5 then raise; end if;
    end;
  end loop;

  return jsonb_build_object('code', new_code, 'expires_at', expires);
end;
$$;


--
-- Name: current_charter_version(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.current_charter_version() RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$ select '1.1'::text $$;


--
-- Name: curriculum_adaptation_max_percent(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.curriculum_adaptation_max_percent() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(
    (select (value ->> 'maxPercent')::numeric::integer from public.site_settings where key = 'curriculum.adaptation'),
    30)
$$;


--
-- Name: decide_purchase_request(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decide_purchase_request(p_id uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: decide_session_change(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decide_session_change(p_request uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  s record;
  e record;
  instructor_user uuid;
begin
  if not public.has_permission('canManageEnrollments') then
    raise exception 'ليس لديك صلاحية البت في طلبات التأجيل' using errcode = '42501';
  end if;
  select * into r from public.session_change_requests where id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'الطلب غير موجود أو سبق البتّ فيه' using errcode = '23514';
  end if;
  select * into s from public.sessions where id = r.session_id for update;
  select * into e from public.enrollments where id = s.enrollment_id;

  if p_approve then
    if s.status not in ('pending', 'scheduled', 'confirmed') then
      raise exception 'لم تعد الجلسة قابلة لتغيير الموعد' using errcode = '23514';
    end if;
    if s.instructor_id is not null and exists (
         select 1 from public.sessions o
          where o.instructor_id = s.instructor_id and o.id <> s.id
            and o.status in ('pending', 'scheduled', 'confirmed')
            and o.scheduled_at is not null
            and abs(extract(epoch from (o.scheduled_at - r.proposed_at))) < 2400) then
      raise exception 'يتعارض الموعد المقترح مع جلسة أخرى للمدرب' using errcode = '23514';
    end if;
    update public.sessions set scheduled_at = r.proposed_at, status = 'scheduled' where id = s.id;
  end if;

  update public.session_change_requests
     set status = case when p_approve then 'approved' else 'rejected' end::public.change_request_status,
         admin_note = p_note, decided_by = auth.uid(), decided_at = now()
   where id = r.id;

  select user_id into instructor_user from public.instructors where id = s.instructor_id;
  perform public.notify_user(r.requester_id,
    case when p_approve then 'تمت الموافقة على تغيير الموعد' else 'تعذّر تغيير الموعد' end,
    case when p_approve then 'تم تحديث موعد الجلسة.' else coalesce(nullif(btrim(p_note), ''), 'لم تتم الموافقة على الطلب.') end,
    '/account/sessions');
  if p_approve then
    if e.guardian_id <> r.requester_id then
      perform public.notify_user(e.guardian_id, 'تغيّر موعد جلسة', 'تم تحديث موعد إحدى الجلسات.', '/account/sessions');
    end if;
    if instructor_user is not null and instructor_user <> r.requester_id then
      perform public.notify_user(instructor_user, 'تغيّر موعد جلسة', 'تم تحديث موعد إحدى جلساتك.', '/instructor/sessions');
    end if;
  end if;
end;
$$;


--
-- Name: decide_session_swap(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decide_session_swap(p_request uuid, p_approve boolean, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r        public.session_swap_requests;
  s        public.sessions;
  partner  public.sessions;
  e        public.enrollments;
  cap      integer;
  projected integer;
  note     text := nullif(btrim(coalesce(p_note, '')), '');
  to_title text;
  acct     uuid;
  ins_user uuid;
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  if note is not null and char_length(note) > 500 then
    raise exception 'الملاحظة أطول من 500 حرف' using errcode = '23514';
  end if;
  select * into r from public.session_swap_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status <> 'pending' then
    raise exception 'الطلب ليس معلّقًا' using errcode = '23514';
  end if;
  if not p_approve and note is null then
    raise exception 'اكتب سبب الرفض للمدرب.' using errcode = '23514';
  end if;

  select * into e from public.enrollments where id = r.enrollment_id;
  select ins.user_id into ins_user from public.instructors ins where ins.id = r.instructor_id;

  if p_approve then
    select * into s from public.sessions where id = r.session_id;
    if not found or s.program_session_id is distinct from r.from_program_session_id
       or s.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (s.scheduled_at is not null and s.scheduled_at <= now()) then
      raise exception 'تغيّرت الجلسة منذ الطلب؛ ارفضه ليعيد المدرب الاقتراح.' using errcode = '23514';
    end if;
    if r.kind = 'reorder' then
      select * into partner from public.sessions where id = r.partner_session_id;
      if not found or partner.program_session_id is distinct from r.to_program_session_id
         or partner.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (partner.scheduled_at is not null and partner.scheduled_at <= now()) then
        raise exception 'تغيّرت جلسة البديل منذ الطلب؛ ارفضه ليعيد المدرب الاقتراح.' using errcode = '23514';
      end if;
    elsif exists (select 1 from public.sessions where enrollment_id = r.enrollment_id and program_session_id = r.to_program_session_id) then
      raise exception 'البديل صار مستخدمًا في الاشتراك؛ ارفض الطلب.' using errcode = '23514';
    end if;

    select floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer into cap
      from public.program_plans pl where pl.id = e.plan_id;
    projected := public.swap_projected_changes(r.enrollment_id, s.id, r.to_program_session_id,
                   partner.id, case when partner.id is not null then r.from_program_session_id end);
    if projected > coalesce(cap, 0) then
      raise exception 'التطبيق يتجاوز حد التكييف لهذه الخطة (% من %)', projected, coalesce(cap, 0) using errcode = '23514';
    end if;

    update public.sessions set program_session_id = r.to_program_session_id where id = s.id;
    if partner.id is not null then
      update public.sessions set program_session_id = r.from_program_session_id where id = partner.id;
    end if;
  end if;

  update public.session_swap_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now(), decision_note = note
   where id = r.id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), case when p_approve then 'approve' else 'reject' end, 'session_swap_request', r.id::text,
          jsonb_build_object('kind', r.kind, 'session', r.session_id));

  perform public.notify_user(ins_user,
    case when p_approve then 'اعتُمد تكييف الجلسة' else 'رُفض تكييف الجلسة' end,
    case when p_approve then 'اعتمد المشرف اقتراحك وتغيّر محتوى الجلسة.' else 'سبب الرفض: ' || note end,
    '/instructor/sessions/' || r.session_id::text);

  if p_approve then
    select title into to_title from public.program_sessions where id = r.to_program_session_id;
    select cp.account_profile_id into acct from public.child_profiles cp where cp.id = e.child_id;
    perform public.notify_user(e.guardian_id, 'كُيِّفت جلسة قادمة لطفلك',
      'اختار المدرب والمشرف لطفلك جلسة «' || coalesce(to_title, '') || '» لتناسبه أكثر. السبب: ' || r.reason, '/account/sessions');
    if acct is not null and acct <> e.guardian_id then
      perform public.notify_user(acct, 'كُيِّفت جلسة قادمة لك', 'تغيّر موضوع جلستك القادمة إلى «' || coalesce(to_title, '') || '».', '/account/sessions');
    end if;
  end if;
end;
$$;


--
-- Name: discount_codes_after_insert_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.discount_codes_after_insert_audit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is not null then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'create', 'discount_codes', new.id::text,
            jsonb_build_object('code', new.code, 'kind', new.kind, 'value', new.value, 'max_uses', new.max_uses));
  end if;
  return new;
end;
$$;


--
-- Name: discount_codes_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.discount_codes_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();
  if auth.uid() is null then return new; end if;
  if new.id is distinct from old.id or new.code is distinct from old.code
     or new.kind is distinct from old.kind or new.value is distinct from old.value
     or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'لا تُعدَّل قيمة الكود ولا نوعه؛ أوقفه وأنشئ كودًا جديدًا' using errcode = '42501';
  end if;
  -- العدّاد يغيّره مُشغِّلا الاشتراك فقط (عمق المُشغِّلات > 1)، لا أي تحديث مباشر.
  if new.uses_count is distinct from old.uses_count and pg_trigger_depth() <= 1 then
    raise exception 'عدّاد الاستخدام يُحدَّث تلقائيًا ولا يُعدَّل يدويًا' using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: engagement_config(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.engagement_config() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  stored jsonb := (select value from public.site_settings where key = 'engagement.config');
  goal integer := 4;
  win integer := 3;
  gname text := 'بوصلة';
  lv jsonb := '[{"name":"مستكشف","minPercent":0},{"name":"منطلق","minPercent":10},{"name":"صاعد","minPercent":25},{"name":"مبادر","minPercent":45},{"name":"قائد صغير","minPercent":70},{"name":"رائد","minPercent":100}]'::jsonb;
begin
  if stored is not null and jsonb_typeof(stored) = 'object' then
    if jsonb_typeof(stored -> 'weeklyGoal') = 'number' and (stored ->> 'weeklyGoal')::numeric between 1 and 6 then
      goal := (stored ->> 'weeklyGoal')::numeric::integer;
    end if;
    if jsonb_typeof(stored -> 'windowDays') = 'number' and (stored ->> 'windowDays')::numeric between 1 and 7 then
      win := (stored ->> 'windowDays')::numeric::integer;
    end if;
    if jsonb_typeof(stored -> 'guideName') = 'string' and char_length(btrim(stored ->> 'guideName')) between 1 and 20 then
      gname := btrim(stored ->> 'guideName');
    end if;
    if jsonb_typeof(stored -> 'levels') = 'array' and jsonb_array_length(stored -> 'levels') between 2 and 10 then
      lv := stored -> 'levels';
    end if;
  end if;
  return jsonb_build_object('weeklyGoal', goal, 'windowDays', win, 'guideName', gname, 'levels', lv);
end;
$$;


--
-- Name: engagement_open(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.engagement_open() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce((select value -> 'engagement.weekly_path' = 'true'::jsonb from public.site_settings where key = 'features.flags'), false)
$$;


--
-- Name: enrollments_after_activate(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_after_activate() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    perform public.generate_enrollment_sessions(new.id);
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_before_insert(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_before_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  c record;
  plan record;
  prog record;
  dc record;
  privileged boolean := (auth.uid() is null or public.has_permission('canManageEnrollments'));
begin
  select * into c from public.child_profiles where id = new.child_id;
  if not found then
    raise exception 'الطفل غير موجود' using errcode = '23514';
  end if;
  if c.guardian_id <> new.guardian_id then
    raise exception 'الطفل لا يتبع ولي الأمر هذا' using errcode = '42501';
  end if;
  if c.archived_at is not null then
    raise exception 'ملف الطفل مؤرشف' using errcode = '23514';
  end if;

  select * into plan from public.program_plans where id = new.plan_id;
  if not found or (not plan.is_active and not privileged) then
    raise exception 'هذه الخطة غير متاحة' using errcode = '23514';
  end if;
  select * into prog from public.programs where id = plan.program_id;
  if (not prog.is_active) and not privileged then
    raise exception 'هذا البرنامج غير متاح' using errcode = '23514';
  end if;

  if public.age_band_for(c.birth_date) is distinct from prog.age_band then
    raise exception 'عمر الطفل لا يناسب الفئة العمرية لهذا البرنامج' using errcode = '23514';
  end if;

  if not privileged then
    new.status := 'pending_payment';
    new.instructor_id := null;
    new.receipt_path := null;
    new.started_at := null;
    new.recording_consent_at := null;
    new.discount_amount := 0;
    new.discount_code_id := null;
  end if;

  -- كود الخصم: يُطبَّع ثم يُتحقق منه بقفل الصف. المعرّف والخصم يُحسبان هنا فقط.
  new.discount_code := nullif(upper(btrim(coalesce(new.discount_code, ''))), '');
  if new.discount_code is null then
    new.discount_code_id := null;
  else
    select * into dc from public.discount_codes where code = new.discount_code for update;
    if not found or not dc.is_active
       or (dc.valid_from is not null and now() < dc.valid_from)
       or (dc.valid_until is not null and now() > dc.valid_until)
       or (dc.max_uses is not null and dc.uses_count >= dc.max_uses) then
      raise exception 'كود الخصم غير صالح أو منتهي' using errcode = '23514';
    end if;
    new.discount_amount := least(
      case when dc.kind = 'percent' then round(plan.price_total * dc.value / 100, 2) else dc.value end,
      plan.price_total);
    new.discount_code_id := dc.id;
    update public.discount_codes set uses_count = uses_count + 1 where id = dc.id;
  end if;

  -- ⚠️ المبلغ يُحسب هنا دائمًا. لا يُقبل أي مبلغ من العميل.
  new.amount := greatest(plan.price_total - new.discount_amount, 0);
  return new;
end;
$$;


--
-- Name: enrollments_before_update(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_before_update() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  can_confirm boolean := public.has_permission('canConfirmPayments');
  can_manage  boolean := public.has_permission('canManageEnrollments');
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;  -- الخادم
  end if;

  -- حقول ثابتة لكل أحد (عدا الخادم)
  if new.guardian_id is distinct from old.guardian_id
     or new.child_id is distinct from old.child_id
     or new.plan_id is distinct from old.plan_id
     or new.amount is distinct from old.amount
     or new.discount_code is distinct from old.discount_code
     or new.discount_code_id is distinct from old.discount_code_id
     or new.payment_reference is distinct from old.payment_reference then
    raise exception 'لا يمكن تعديل الولي أو الطفل أو الخطة أو المبلغ أو كود الخصم' using errcode = '42501';
  end if;

  if not (can_confirm or can_manage) then
    -- ولي الأمر
    if new.instructor_id is distinct from old.instructor_id
       or new.discount_amount is distinct from old.discount_amount
       or new.started_at is distinct from old.started_at then
      raise exception 'هذه الحقول تُعدَّل من الإدارة فقط' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if old.status = 'pending_payment' and new.status = 'awaiting_verification' then
        if new.receipt_path is null or new.payment_method is null then
          raise exception 'ارفع الإيصال واختر طريقة الدفع أولًا' using errcode = '23514';
        end if;
      elsif old.status in ('pending_payment', 'awaiting_verification') and new.status = 'cancelled' then
        null;  -- يلغي قبل التأكيد
      else
        raise exception 'لا يمكن تغيير حالة التسجيل بهذه الطريقة' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- إداري: تأكيد الدفع يحتاج canConfirmPayments تحديدًا
  if new.status is distinct from old.status and new.status = 'active' and not can_confirm then
    raise exception 'تأكيد الدفع يحتاج صلاحية canConfirmPayments' using errcode = '42501';
  end if;
  if new.status = 'active' and old.status <> 'active' and new.started_at is null then
    new.started_at := now();
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_check_instructor(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_check_instructor() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.instructor_id is not null
     and (tg_op = 'INSERT' or new.instructor_id is distinct from old.instructor_id)
     and auth.uid() is not null
     and not coalesce(public.instructor_accredited_for_plan(new.instructor_id, new.plan_id), false) then
    raise exception 'المدرب غير معتمد لمجالات هذا البرنامج وفئته العمرية' using errcode = '23514';
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_discount_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_discount_limit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  lim integer;
begin
  if new.discount_code_id is null then return new; end if;
  select max_per_guardian into lim from public.discount_codes where id = new.discount_code_id;
  if lim is not null and (
       select count(*) from public.enrollments e
        where e.guardian_id = new.guardian_id and e.discount_code_id = new.discount_code_id
          and e.status <> 'cancelled') >= lim then
    raise exception 'كود الخصم غير صالح أو منتهي' using errcode = '23514';
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_make_installments(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_make_installments() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  sch record;
  has_scheme boolean := false;
  today date := (now() at time zone 'Africa/Cairo')::date;
  r record;
begin
  if new.installment_scheme_id is not null then
    select * into sch from public.installment_schemes where id = new.installment_scheme_id;
    has_scheme := found;
  end if;

  if not has_scheme or new.amount <= 0 then
    insert into public.enrollment_installments (enrollment_id, seq, amount, due_on, status, paid_at)
    values (new.id, 1, new.amount, today,
            case when new.status = 'active' then 'paid' else 'pending' end,
            case when new.status = 'active' then now() end);
  else
    for r in select * from public.split_installments(new.amount, sch.percents::numeric[], today, sch.interval_days) loop
      insert into public.enrollment_installments (enrollment_id, seq, amount, due_on, status, paid_at)
      values (new.id, r.seq, r.amount, r.due_on,
              case when r.seq = 1 and new.status = 'active' then 'paid' else 'pending' end,
              case when r.seq = 1 and new.status = 'active' then now() end);
    end loop;
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_recording_consent_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_recording_consent_guard() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  if new.recording_consent_at is distinct from old.recording_consent_at
     and auth.uid() is not null
     and coalesce(current_setting('raed.recording_rpc', true), '') <> 'on' then
    raise exception 'موافقة التسجيل يمنحها ولي الأمر أو يسحبها من شاشة الاشتراك فقط' using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_release_discount(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_release_discount() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.status = 'cancelled' and old.status in ('pending_payment', 'awaiting_verification')
     and new.discount_code_id is not null then
    update public.discount_codes set uses_count = greatest(uses_count - 1, 0)
     where id = new.discount_code_id;
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_scheme_check(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_scheme_check() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.installment_scheme_id is not null and auth.uid() is not null then
    if not exists (select 1 from public.available_installment_schemes() a where a.id = new.installment_scheme_id) then
      raise exception 'الدفع على أقساط غير متاح حاليًا' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_scheme_immutable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_scheme_immutable() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is not null and new.installment_scheme_id is distinct from old.installment_scheme_id then
    raise exception 'لا يمكن تغيير نموذج التقسيط بعد الاشتراك' using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: enrollments_sync_installments(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enrollments_sync_installments() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'awaiting_verification' and old.status = 'pending_payment' then
    update public.enrollment_installments
       set status = 'awaiting_verification', payment_method = new.payment_method, receipt_path = new.receipt_path
     where enrollment_id = new.id and seq = 1 and status = 'pending';
  elsif new.status = 'pending_payment' and old.status = 'awaiting_verification' then
    update public.enrollment_installments
       set status = 'pending', receipt_path = null
     where enrollment_id = new.id and seq = 1 and status = 'awaiting_verification';
  elsif new.status = 'active' and old.status in ('pending_payment', 'awaiting_verification') then
    update public.enrollment_installments
       set status = 'paid', paid_at = now(), confirmed_by = auth.uid(),
           payment_method = coalesce(new.payment_method, payment_method)
     where enrollment_id = new.id and seq = 1 and status in ('pending', 'awaiting_verification');
  elsif new.status = 'cancelled' then
    update public.enrollment_installments
       set status = 'cancelled'
     where enrollment_id = new.id and status in ('pending', 'awaiting_verification');
  end if;
  return new;
end;
$$;


--
-- Name: evaluate_badges(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.evaluate_badges(p_child uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  b record;
  cnt integer;
  awarded integer := 0;
  goal integer := (public.engagement_config() ->> 'weeklyGoal')::integer;
begin
  for b in
    select * from public.badges bd
    where bd.is_active
      and not exists (select 1 from public.child_badges cb where cb.child_id = p_child and cb.badge_id = bd.id)
  loop
    cnt := 0;
    case b.rule ->> 'type'
      when 'challenges_completed' then
        select count(*) into cnt from public.challenge_assignments
         where child_id = p_child and status = 'answered';
      when 'domain_challenges' then
        select count(*) into cnt
          from public.challenge_assignments a join public.challenge_items i on i.id = a.item_id
         where a.child_id = p_child and a.status = 'answered' and i.domain::text = b.rule ->> 'domain';
      when 'correct_streak' then
        select coalesce(max(len), 0) into cnt from (
          select count(*) as len from (
            select is_correct,
                   row_number() over (order by answered_at) - row_number() over (partition by is_correct order by answered_at) as grp
              from public.challenge_assignments
             where child_id = p_child and status = 'answered'
          ) s where is_correct group by grp
        ) t;
      when 'sessions_attended' then
        select count(*) into cnt from public.points_ledger where child_id = p_child and source_type = 'session_completed';
      when 'feedback_given' then
        select count(*) into cnt from public.points_ledger where child_id = p_child and source_type = 'session_feedback';
      when 'domain_sessions_completed' then
        select count(*) into cnt
          from public.points_ledger pl
          join public.sessions s on s.id::text = pl.source_id
          join public.program_sessions ps on ps.id = s.program_session_id
         where pl.child_id = p_child and pl.source_type = 'session_completed' and ps.domain::text = b.rule ->> 'domain';
      when 'missions_done' then
        select count(*) into cnt from public.daily_activities da
          left join public.program_sessions ps on ps.id = da.program_session_id
         where da.child_id = p_child and da.slot = 'mission' and da.status = 'done'
           and (b.rule ->> 'domain' is null or ps.domain::text = b.rule ->> 'domain');
      when 'season_activities' then
        -- أنشطة أتمّها الطفل داخل نافذة الموسم المرتبط بالشارة (تاريخ إسناد النشاط بين بداية الموسم ونهايته)
        select count(*) into cnt
          from public.daily_activities da
          join public.seasons se on se.id::text = b.rule ->> 'season'
         where da.child_id = p_child and da.status = 'done'
           and da.assigned_for between se.starts_on and se.ends_on;
      when 'reviews_done' then
        select count(*) into cnt from public.daily_activities
         where child_id = p_child and slot = 'review' and status = 'done';
      when 'weekly_goal_streak' then
        -- أطول سلسلة أسابيع متتالية حقق فيها الطفل الهدف الأسبوعي
        select coalesce(max(n), 0) into cnt from (
          select count(*) as n from (
            select ws, ws - (row_number() over (order by ws))::integer * 7 as grp
              from (select public.cairo_week_start(assigned_for) as ws from public.daily_activities
                     where child_id = p_child and status = 'done'
                     group by 1 having count(*) >= goal) w
          ) r group by grp
        ) t;
      else
        cnt := 0;
    end case;

    if cnt >= (b.rule ->> 'count')::int then
      insert into public.child_badges (child_id, badge_id) values (p_child, b.id)
      on conflict (child_id, badge_id) do nothing;
      awarded := awarded + 1;
    end if;
  end loop;
  return awarded;
end;
$$;


--
-- Name: express_offering_interest(uuid, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.express_offering_interest(p_offering uuid, p_child uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  o record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'تسجيل الاهتمام لولي الأمر فقط' using errcode = '42501';
  end if;

  select id, title, status into o from public.offerings where id = p_offering;
  if not found or o.status <> 'published' then
    raise exception 'هذا العرض غير متاح حاليًا' using errcode = '23514';
  end if;

  if p_child is not null and not exists (
    select 1 from public.child_profiles c where c.id = p_child and c.guardian_id = auth.uid()
  ) then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if note_clean is not null and char_length(note_clean) > 500 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;

  begin
    insert into public.offering_interests (offering_id, guardian_id, child_id, note)
    values (p_offering, auth.uid(), p_child, note_clean)
    returning id into rid;
  exception when unique_violation then
    raise exception 'سجّلتَ اهتمامك بهذا العرض بالفعل، وسنتواصل معك' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'اهتمام جديد بعرض', o.title, '/admin/offerings');
  return rid;
end;
$$;


--
-- Name: generate_enrollment_sessions(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_enrollment_sessions(p_enrollment uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
declare
  e record;
  plan record;
  slot_dow integer;
  slot_time time;
  today_local date;
  first_date date;
  i integer;
  ps_id uuid;
  at_ts timestamptz;
  st public.session_status;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then
    raise exception 'التسجيل غير موجود' using errcode = '23514';
  end if;
  if exists (select 1 from public.sessions where enrollment_id = p_enrollment) then
    return 0;
  end if;
  select * into plan from public.program_plans where id = e.plan_id;

  if e.preferred_slot is not null
     and (e.preferred_slot ->> 'day') ~ '^[1-7]$'
     and (e.preferred_slot ->> 'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    slot_dow := (e.preferred_slot ->> 'day')::int;
    slot_time := (e.preferred_slot ->> 'time')::time;
    today_local := (now() at time zone 'Africa/Cairo')::date;
    first_date := today_local + (((slot_dow - extract(isodow from today_local)::int) + 7) % 7);
    -- لا نبدأ بموعد أقرب من ٢٤ ساعة
    if ((first_date + slot_time) at time zone 'Africa/Cairo') < now() + interval '24 hours' then
      first_date := first_date + 7;
    end if;
  end if;

  for i in 1..plan.sessions_count loop
    select id into ps_id from public.program_sessions
      where program_id = plan.program_id and position = i;
    if first_date is not null then
      at_ts := ((first_date + (i - 1) * 7) + slot_time) at time zone 'Africa/Cairo';
      st := 'pending';  -- مُحتسَب لا مُتَّفق عليه: الإدارة تثبّته
    else
      at_ts := null;
      st := 'unscheduled';
    end if;
    insert into public.sessions (enrollment_id, position, program_session_id, instructor_id, scheduled_at, status)
    values (p_enrollment, i, ps_id, e.instructor_id, at_ts, st);
  end loop;

  return plan.sessions_count;
end;
$_$;


--
-- Name: generate_weekly_reports(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_weekly_reports(p_week date) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  wk date := public.cairo_week_start(p_week);
  e record;
  m jsonb;
  n integer := 0;
begin
  for e in
    select en.id, en.child_id, en.guardian_id, en.instructor_id
      from public.enrollments en
     where en.status in ('active', 'completed', 'paused')
  loop
    m := public.weekly_report_metrics(e.child_id, e.id, wk);
    -- لا تقرير لأسبوع بلا أي نشاط.
    continue when (m ->> 'sessions_total')::int = 0 and (m ->> 'challenges_assigned')::int = 0;

    insert into public.weekly_reports (child_id, guardian_id, enrollment_id, instructor_id, week_start, metrics)
    values (e.child_id, e.guardian_id, e.id, e.instructor_id, wk, m)
    on conflict (child_id, week_start) do update
      set metrics = excluded.metrics, instructor_id = excluded.instructor_id
      where public.weekly_reports.status = 'draft';
    n := n + 1;
  end loop;
  return n;
end;
$$;


--
-- Name: grant_points(uuid, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.grant_points(p_child uuid, p_rule text, p_source_type text, p_source_id text, p_reason text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  pts integer;
  inserted integer;
begin
  select points into pts from public.points_rules where key = p_rule and is_active;
  if pts is null or pts <= 0 then
    return 0;
  end if;
  insert into public.points_ledger (child_id, points, source_type, source_id, reason)
  values (p_child, pts, p_source_type, p_source_id, p_reason)
  on conflict (child_id, source_type, source_id) do nothing;
  get diagnostics inserted = row_count;
  return case when inserted = 1 then pts else 0 end;
end;
$$;


--
-- Name: guardian_blocked_from_answer(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardian_blocked_from_answer(p_child uuid, p_item uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
           select 1 from public.child_profiles c
            where c.id = p_child and c.guardian_id = auth.uid()
              and c.account_profile_id is distinct from auth.uid())
     and public.teen_answer_private(p_child, p_item)
$$;


--
-- Name: guardian_measurement_report(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardian_measurement_report(p_enrollment uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  out jsonb := '[]'::jsonb;
  pt text;
  doms jsonb;
begin
  if auth.uid() is null or not public.measurement_enabled()
     or not exists (select 1 from public.enrollments e where e.id = p_enrollment and e.guardian_id = auth.uid()) then
    return out;
  end if;
  foreach pt in array array['baseline', 'mid', 'end'] loop
    if exists (select 1 from public.measurement_reviews v where v.enrollment_id = p_enrollment and v.point = pt) then
      select coalesce(jsonb_agg(jsonb_build_object('domain', s.domain, 'level', s.level) order by s.domain), '[]'::jsonb)
        into doms from public.measurement_scores(p_enrollment, pt, true) s where s.level is not null;
      if jsonb_array_length(doms) > 0 then
        out := out || jsonb_build_array(jsonb_build_object('point', pt, 'domains', doms));
      end if;
    end if;
  end loop;
  return out;
end;
$$;


--
-- Name: guardian_purchase_requests(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardian_purchase_requests() RETURNS TABLE(request_id uuid, child_id uuid, child_name text, kind text, plan_id uuid, session_id uuid, target_name text, sessions_count integer, price numeric, starts_at timestamp with time zone, status text, note text, decision_note text, created_at timestamp with time zone, decided_at timestamp with time zone, fulfilled boolean, available boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: guardian_session_view(uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guardian_session_view(p_sessions uuid[]) RETURNS TABLE(session_id uuid, title text, adapted boolean, adaptation_reason text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select s.id, ps.title, (ps.position <> s.position),
         case when ps.position <> s.position then
           (select r.reason from public.session_swap_requests r
             where r.status = 'approved' and (r.session_id = s.id or r.partner_session_id = s.id)
             order by r.decided_at desc limit 1)
         end
    from public.sessions s
    left join public.program_sessions ps on ps.id = s.program_session_id
   where s.id = any (p_sessions) and s.enrollment_id = any (public.my_enrollment_ids())
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  display_name text;
  want_member  boolean := (new.raw_user_meta_data ->> 'signup_kind') = 'member';
  bd           date;
  new_role     public.user_role := 'guardian';
begin
  display_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if display_name is null then
    display_name := coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'مستخدم');
  end if;

  -- «مستخدم»: فقط بتاريخ ميلاد صالح عمره 15–18. غير ذلك يبقى guardian (الأقل ضررًا، والخادم يتحقق قبلها).
  if want_member then
    begin
      bd := (new.raw_user_meta_data ->> 'birth_date')::date;
    exception when others then
      bd := null;
    end;
    if bd is not null
       and bd <= current_date and bd > date '1990-01-01'
       and date_part('year', age(current_date, bd)) between 15 and 18 then
      new_role := 'member';
    else
      bd := null;
    end if;
  end if;

  insert into public.user_profiles (id, full_name, role, birth_date)
  values (new.id, left(display_name, 120), new_role, bd);
  return new;
end;
$$;


--
-- Name: has_permission(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_permission(perm text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1
    from public.user_profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
    where p.id = auth.uid()
      and p.archived_at is null and p.suspended_at is null
      and (
        p.role = 'super_admin'
        or (p.role = 'general_supervisor' and perm = any (coalesce(r.permissions, '{}')))
      )
  );
$$;


--
-- Name: installment_percents_ok(numeric[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.installment_percents_ok(p numeric[]) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  select p is not null
     and cardinality(p) between 2 and 6
     and (select bool_and(x > 0 and x < 100) from unnest(p) x)
     and (select sum(x) from unnest(p) x) = 100;
$$;


--
-- Name: installments_config(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.installments_config() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select jsonb_build_object('enabled', false, 'graceDays', 7, 'remindDaysBefore', 3, 'autoPause', false)
         || coalesce((select value from public.site_settings where key = 'installments.config'), '{}'::jsonb);
$$;


--
-- Name: instructor_accredited_for_plan(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_accredited_for_plan(p_instructor uuid, p_plan uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select i.status = 'active'
     and not exists (
       select 1
       from public.program_plans pl
       join public.programs pr on pr.id = pl.program_id
       cross join lateral unnest(pr.domains) as d(domain)
       where pl.id = p_plan
         and not exists (
           select 1 from public.trainer_accreditations a
           where a.instructor_id = i.id and a.domain = d.domain
             and a.age_band = pr.age_band and a.status = 'approved'
         )
     )
  from public.instructors i where i.id = p_instructor
$$;


--
-- Name: instructor_assigned_to(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_assigned_to(p_enrollment uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select public.my_instructor_id() is not null
     and exists (select 1 from public.enrollments e
                  where e.id = p_enrollment and e.instructor_id = public.my_instructor_id())
$$;


--
-- Name: instructor_can_see_child(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_can_see_child(p_child uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1
    from public.enrollments e
    where e.child_id = p_child
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;


--
-- Name: instructor_can_see_enrollment(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_can_see_enrollment(p_enrollment uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.enrollments e
    where e.id = p_enrollment
      and public.my_instructor_id() is not null
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;


--
-- Name: instructor_can_see_intake(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_can_see_intake(p_child uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select public.my_instructor_id() is not null
     and (
       public.instructor_can_see_child(p_child)
       or exists (
         select 1 from public.intro_sessions s
          where s.child_id = p_child
            and s.instructor_id = public.my_instructor_id()
            and s.status in ('scheduled', 'completed')
       )
     )
$$;


--
-- Name: instructor_cancel_session(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructor_cancel_session(p_session uuid, p_reason text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  me     uuid := public.my_instructor_id();
  s      public.sessions;
  reason text := btrim(coalesce(p_reason, ''));
  kind   text;
begin
  if me is null then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null or s.scheduled_at <= now() then
    raise exception 'لا يمكن إلغاء هذه الجلسة' using errcode = '23514';
  end if;
  if char_length(reason) < 3 or char_length(reason) > 500 then
    raise exception 'اكتب سبب الإلغاء (3 إلى 500 حرف)' using errcode = '23514';
  end if;
  kind := case when s.scheduled_at - now() >= interval '24 hours' then 'notice' else 'late' end;
  perform public.apply_instructor_absence(p_session, kind, reason);
  return kind;
end;
$$;


--
-- Name: instructors_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.instructors_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is not null then
    if not public.has_permission('canManageInstructors') then
      if new.status is distinct from old.status or new.user_id is distinct from old.user_id
         or new.pipeline_exempt is distinct from old.pipeline_exempt then
        raise exception 'حالة المدرب تُعدَّل من الإدارة فقط' using errcode = '42501';
      end if;
      if new.display_name is distinct from old.display_name
         or new.bio is distinct from old.bio
         or new.specialties is distinct from old.specialties
         or new.years_experience is distinct from old.years_experience
         or new.avatar_url is distinct from old.avatar_url
         or new.profile_approved_at is distinct from old.profile_approved_at then
        raise exception 'الملف العام يُعتمد من الإدارة: أرسل طلب تعديل' using errcode = '42501';
      end if;
    end if;
    if new.status = 'active' and old.status is distinct from 'active'
       and not new.pipeline_exempt and not public.trainer_pipeline_complete(new.id) then
      raise exception 'لا يُفعَّل المدرب قبل اجتياز كل مراحل مساره' using errcode = '23514';
    end if;
  end if;
  if new.weekly_schedule is distinct from old.weekly_schedule
     and not public.is_valid_weekly_schedule(new.weekly_schedule) then
    raise exception 'جدول التوافر غير صالح: نوافذ لا تقل عن 40 دقيقة، من قبل إلى، بلا تداخل في اليوم الواحد'
      using errcode = '23514';
  end if;
  return new;
end;
$$;


--
-- Name: is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = auth.uid()
      and p.role in ('general_supervisor', 'super_admin')
      and p.archived_at is null and p.suspended_at is null
  );
$$;


--
-- Name: is_super_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_super_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = auth.uid()
      and p.role = 'super_admin'
      and p.archived_at is null and p.suspended_at is null
  );
$$;


--
-- Name: is_valid_weekly_schedule(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_valid_weekly_schedule(p jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $_$
declare
  w jsonb;
  d integer;
  f time;
  t time;
  seen jsonb := '[]'::jsonb;
  prev jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'array' then return false; end if;
  if jsonb_array_length(p) > 28 then return false; end if;
  for w in select * from jsonb_array_elements(p) loop
    if jsonb_typeof(w) <> 'object' then return false; end if;
    if (w ->> 'day') is null or (w ->> 'day') !~ '^[1-7]$' then return false; end if;
    if (w ->> 'from') is null or (w ->> 'from') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
    if (w ->> 'to') is null or (w ->> 'to') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then return false; end if;
    d := (w ->> 'day')::int;
    f := (w ->> 'from')::time;
    t := (w ->> 'to')::time;
    if t < f + interval '40 minutes' or f + interval '40 minutes' < f then return false; end if;
    for prev in select * from jsonb_array_elements(seen) loop
      if (prev ->> 'day')::int = d
         and f < (prev ->> 'to')::time and t > (prev ->> 'from')::time then
        return false;
      end if;
    end loop;
    seen := seen || jsonb_build_array(w);
  end loop;
  return true;
end;
$_$;


--
-- Name: mark_coach_message_read(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_coach_message_read(p_message uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.coach_messages m
     set read_at = coalesce(m.read_at, now())
   where m.id = p_message
     and exists (select 1 from public.child_profiles c where c.id = m.child_id and c.account_profile_id = auth.uid());
end;
$$;


--
-- Name: mark_trainer_thread_read(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_trainer_thread_read(p_enrollment uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  who text;
begin
  if exists (select 1 from public.enrollments e where e.id = p_enrollment and e.guardian_id = auth.uid()) then
    who := 'instructor';
  elsif public.instructor_assigned_to(p_enrollment) then
    who := 'guardian';
  else
    return;
  end if;
  update public.trainer_messages
     set read_at = now()
   where enrollment_id = p_enrollment and sender = who and read_at is null;
end;
$$;


--
-- Name: measurement_enabled(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_enabled() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce((select (value ->> 'enabled')::boolean from public.site_settings where key = 'measurement.config'), false)
$$;


--
-- Name: measurement_form_for(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_form_for(p_point text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  select case p_point when 'mid' then 'B' else 'A' end
$$;


--
-- Name: measurement_form_items(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_form_items(p_enrollment uuid, p_point text, p_source text) RETURNS TABLE(item_id uuid, domain public.content_domain, item_position integer, body text, answered smallint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e public.enrollments;
  band public.age_band;
begin
  if public.measurement_my_source(p_enrollment) is distinct from p_source or not public.measurement_point_open(p_enrollment, p_point) then
    return;
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  return query
    select i.id, i.domain, i.position, i.body,
           (select r.value from public.measurement_responses r
             where r.enrollment_id = p_enrollment and r.point = p_point and r.item_id = i.id)
      from public.measurement_items i
     where i.age_band = band and i.source = p_source and i.form = public.measurement_form_for(p_point) and i.status = 'approved'
     order by i.domain, i.position;
end;
$$;


--
-- Name: measurement_my_source(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_my_source(p_enrollment uuid) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e public.enrollments;
  c public.child_profiles;
  band public.age_band;
  me uuid := public.my_instructor_id();
begin
  if auth.uid() is null then return null; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then return null; end if;
  select * into c from public.child_profiles where id = e.child_id;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  if me is not null and (e.instructor_id = me or exists (select 1 from public.sessions s where s.enrollment_id = e.id and s.instructor_id = me)) then
    return 'trainer';
  end if;
  if e.guardian_id = auth.uid() then
    return 'guardian';
  end if;
  if c.account_profile_id = auth.uid() and band <> '6-9' then
    return 'child';
  end if;
  return null;
end;
$$;


--
-- Name: measurement_point_open(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_point_open(p_enrollment uuid, p_point text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e public.enrollments;
  total integer;
  done_n integer;
begin
  if not public.measurement_enabled() or p_point not in ('baseline', 'mid', 'end') then
    return false;
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found or e.status not in ('active', 'completed') then
    return false;
  end if;
  select pl.sessions_count into total from public.program_plans pl where pl.id = e.plan_id;
  select count(*) into done_n from public.sessions where enrollment_id = p_enrollment and status = 'completed';
  return case p_point
    when 'baseline' then done_n <= 2
    when 'mid' then done_n >= ceil(total / 2.0) and done_n < total
    else done_n >= total
  end;
end;
$$;


--
-- Name: measurement_scores(uuid, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_scores(p_enrollment uuid, p_point text, p_guardian boolean) RETURNS TABLE(domain public.content_domain, score numeric, sources integer, level text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e public.enrollments;
  band public.age_band;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then return; end if;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  return query
  with per_source as (
    select i.domain as dom, i.source as src,
           count(*) as total,
           count(r.id) as answered,
           avg(case when r.id is null then null
                    when i.reverse then (4 - r.value) / 3.0 * 100
                    else (r.value - 1) / 3.0 * 100 end) as sc
      from public.measurement_items i
      left join public.measurement_responses r
        on r.item_id = i.id and r.enrollment_id = p_enrollment and r.point = p_point
     where i.age_band = band and i.form = public.measurement_form_for(p_point) and i.status = 'approved'
       and not (p_guardian and i.source = 'child' and public.teen_domain_private(e.child_id, i.domain))
     group by i.domain, i.source
  ), usable as (
    select dom, src, sc from per_source where answered > 0 and answered >= ceil(total * 0.7)
  ), dom_score as (
    select dom, avg(sc) as s, count(*)::integer as n from usable group by dom having count(*) >= 2
  )
  select d.dom, round(d.s, 1), d.n,
         case when t.domain is null then null
              when d.s < t.low then 'starting'
              when d.s < t.high then 'progressing'
              else 'mastered' end
    from dom_score d
    left join public.measurement_thresholds t on t.domain = d.dom and t.age_band = band
   order by d.dom;
end;
$$;


--
-- Name: measurement_status(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_status(p_enrollment uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  src text := public.measurement_my_source(p_enrollment);
  out jsonb := '[]'::jsonb;
  pt text;
  total integer;
  done_n integer;
  band public.age_band;
begin
  if src is null or not public.measurement_enabled() then
    return out;
  end if;
  select pr.age_band into band from public.enrollments e join public.program_plans pl on pl.id = e.plan_id
    join public.programs pr on pr.id = pl.program_id where e.id = p_enrollment;
  foreach pt in array array['baseline', 'mid', 'end'] loop
    select count(*) into total from public.measurement_items i
     where i.age_band = band and i.source = src and i.form = public.measurement_form_for(pt) and i.status = 'approved';
    select count(*) into done_n from public.measurement_responses r
      join public.measurement_items i on i.id = r.item_id
     where r.enrollment_id = p_enrollment and r.point = pt and i.source = src;
    out := out || jsonb_build_array(jsonb_build_object(
      'point', pt, 'open', public.measurement_point_open(p_enrollment, pt), 'total', total, 'answered', done_n));
  end loop;
  return out;
end;
$$;


--
-- Name: my_child_ids(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_child_ids() RETURNS uuid[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(array_agg(id), '{}')
  from public.child_profiles
  where guardian_id = auth.uid() or account_profile_id = auth.uid()
$$;


--
-- Name: my_enrollment_ids(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_enrollment_ids() RETURNS uuid[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(array_agg(e.id), '{}')
  from public.enrollments e
  where e.guardian_id = auth.uid()
     or e.child_id = any (public.my_child_ids())
$$;


--
-- Name: my_instructor_id(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_instructor_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select id from public.instructors where user_id = auth.uid() limit 1
$$;


--
-- Name: my_purchase_requests(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_purchase_requests() RETURNS TABLE(request_id uuid, kind text, target_name text, sessions_count integer, starts_at timestamp with time zone, status text, note text, decision_note text, created_at timestamp with time zone, decided_at timestamp with time zone)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: my_referral_summary(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_referral_summary() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid     uuid := auth.uid();
  v_code  text;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_try   int := 0;
begin
  if uid is null or not exists (
    select 1 from public.user_profiles where id = uid and role = 'guardian' and archived_at is null
  ) then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select code into v_code from public.referral_codes where guardian_id = uid;
  while v_code is null and v_try < 10 loop
    v_try := v_try + 1;
    v_code := 'RAED-' || (
      select string_agg(substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1), '')
      from generate_series(1, 6)
    );
    begin
      insert into public.referral_codes (guardian_id, code) values (uid, v_code);
    exception when unique_violation then
      -- تصادم كود (نادر) أو سباق على الصف نفسه: أعد القراءة وإلا جرّب غيره.
      select code into v_code from public.referral_codes where guardian_id = uid;
    end;
  end loop;
  if v_code is null then
    raise exception 'تعذّر إنشاء الكود' using errcode = '55000';
  end if;

  return jsonb_build_object(
    'code', v_code,
    'invited', (select count(*) from public.signup_attributions where referral_code = v_code));
end;
$$;


--
-- Name: my_workshop_bookings(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_workshop_bookings() RETURNS TABLE(booking_id uuid, status text, amount numeric, hold_expires_at timestamp with time zone, payment_method text, created_at timestamp with time zone, offering_title text, starts_at timestamp with time zone, duration_minutes integer, host_name text, guest_name text, session_status text, child_name text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: notifications_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notifications_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if auth.uid() is not null and (
       new.recipient_id is distinct from old.recipient_id
       or new.title is distinct from old.title
       or new.message is distinct from old.message
       or new.link is distinct from old.link
       or new.created_at is distinct from old.created_at) then
    raise exception 'يمكن تعديل حالة القراءة فقط' using errcode = '42501';
  end if;
  return new;
end;
$$;


--
-- Name: notify_staff(text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_staff(p_permission text, p_title text, p_message text, p_link text DEFAULT NULL::text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  n integer;
begin
  insert into public.notifications (recipient_id, title, message, link)
  select p.id, p_title, p_message, p_link
    from public.user_profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
   where p.archived_at is null and p.suspended_at is null
     and (p.role = 'super_admin'
          or (p.role = 'general_supervisor' and p_permission = any (coalesce(r.permissions, '{}'))));
  get diagnostics n = row_count;
  return n;
end;
$$;


--
-- Name: notify_user(uuid, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_user(p_user uuid, p_title text, p_message text, p_link text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (recipient_id, title, message, link)
  values (p_user, p_title, p_message, p_link);
end;
$$;


--
-- Name: offerings_stamp(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.offerings_stamp() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := now();
  elsif new.status = 'draft' then
    new.published_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;


--
-- Name: pending_purchase_requests_count(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pending_purchase_requests_count() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select count(*)::integer from public.purchase_requests
   where guardian_id = auth.uid() and status = 'pending';
$$;


--
-- Name: pick_challenge_item(uuid, public.age_band, public.content_domain[], uuid, integer, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pick_challenge_item(p_child uuid, p_band public.age_band, p_domains public.content_domain[], p_cur_ps uuid, p_cur_pos integer, p_review boolean) RETURNS uuid
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  picked uuid;
begin
  if p_review then
    select i.id into picked
      from public.challenge_items i join public.program_sessions ips on ips.id = i.program_session_id
     where i.status = 'published' and i.age_band = p_band and i.domain = any (p_domains)
       and ips.position < coalesce(p_cur_pos, 0)
       and not exists (select 1 from public.challenge_assignments a where a.child_id = p_child and a.item_id = i.id)
     order by coalesce(p_cur_pos, 0) - ips.position, i.difficulty, i.created_at, i.id
     limit 1;
    if picked is not null then
      return picked;
    end if;
  end if;

  select i.id into picked
    from public.challenge_items i
    left join public.program_sessions ips on ips.id = i.program_session_id
   where i.status = 'published' and i.age_band = p_band and i.domain = any (p_domains)
     and not exists (select 1 from public.challenge_assignments a where a.child_id = p_child and a.item_id = i.id)
   order by (i.program_session_id is not distinct from p_cur_ps) desc,
            case when ips.position is null then 1 when ips.position <= coalesce(p_cur_pos, 0) then 0 else 2 end,
            abs(coalesce(ips.position, coalesce(p_cur_pos, 0)) - coalesce(p_cur_pos, 0)),
            i.difficulty, i.created_at, i.id
   limit 1;
  return picked;
end;
$$;


--
-- Name: points_ledger_immutable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.points_ledger_immutable() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  if tg_op = 'UPDATE' then
    raise exception 'سجل النقاط لا يُعدَّل' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' and pg_trigger_depth() <= 1 then
    raise exception 'سجل النقاط لا يُحذف' using errcode = '42501';
  end if;
  return old;
end;
$$;


--
-- Name: preview_member_link(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.preview_member_link(p_code text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r jsonb := public.resolve_member_link_code(p_code);
begin
  if r ->> 'status' <> 'ok' then
    return jsonb_build_object('status', r ->> 'status');
  end if;
  return jsonb_build_object('status', 'ok', 'member_name', r ->> 'member_name', 'age', (r ->> 'age')::int);
end;
$$;


--
-- Name: process_installment_reminders(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.process_installment_reminders() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  cfg jsonb := public.installments_config();
  today date := (now() at time zone 'Africa/Cairo')::date;
  grace integer := (cfg ->> 'graceDays')::integer;
  remind integer := (cfg ->> 'remindDaysBefore')::integer;
  auto_pause boolean := (cfg ->> 'autoPause')::boolean;
  r record;
  n_remind integer := 0;
  n_late integer := 0;
  n_pause integer := 0;
begin
  -- تذكير (مرة واحدة لكل قسط) للأقساط اللاحقة فقط؛ الأول يُدفع عند الاشتراك.
  for r in
    select i.id, i.seq, i.amount, i.due_on, e.id as enrollment_id, e.guardian_id
      from public.enrollment_installments i
      join public.enrollments e on e.id = i.enrollment_id
     where i.status = 'pending' and i.seq > 1 and e.status in ('active', 'paused')
       and i.reminder_sent_on is null
       and i.due_on > today and i.due_on <= today + remind
     for update of i skip locked
  loop
    perform public.notify_user(r.guardian_id, 'موعد قسط قريب',
      'القسط رقم ' || r.seq || ' بقيمة ' || r.amount || ' جنيه يستحق يوم ' || to_char(r.due_on, 'YYYY-MM-DD') || '.',
      '/account/enrollments/' || r.enrollment_id);
    update public.enrollment_installments set reminder_sent_on = today where id = r.id;
    n_remind := n_remind + 1;
  end loop;

  -- تأخر: تنبيه ولي الأمر والإدارة مرة واحدة عند أول يوم تأخر.
  for r in
    select i.id, i.seq, i.due_on, e.id as enrollment_id, e.guardian_id
      from public.enrollment_installments i
      join public.enrollments e on e.id = i.enrollment_id
     where i.status in ('pending', 'awaiting_verification') and i.seq > 1 and e.status in ('active', 'paused')
       and i.status = 'pending' and i.overdue_notified_on is null and i.due_on < today
     for update of i skip locked
  loop
    perform public.notify_user(r.guardian_id, 'قسط متأخر',
      'القسط رقم ' || r.seq || ' تجاوز موعده. ادفعه وارفع الإيصال من صفحة الاشتراك لتستمر الجلسات دون انقطاع.',
      '/account/enrollments/' || r.enrollment_id);
    perform public.notify_staff('canConfirmPayments', 'قسط متأخر',
      'قسط متأخر على اشتراك ويحتاج متابعة.', '/admin/enrollments');
    update public.enrollment_installments set overdue_notified_on = today where id = r.id;
    n_late := n_late + 1;
  end loop;

  -- إيقاف اختياري بعد انقضاء المهلة (لا يحدث إلا إن فعّلته الإدارة).
  if auto_pause then
    for r in
      select distinct on (e.id) i.id, e.id as enrollment_id, e.guardian_id
        from public.enrollment_installments i
        join public.enrollments e on e.id = i.enrollment_id
       where i.status = 'pending' and i.seq > 1 and e.status = 'active' and i.due_on + grace < today
       order by e.id, i.due_on
    loop
      update public.enrollments set status = 'paused' where id = r.enrollment_id;
      update public.enrollment_installments set caused_pause = true
       where enrollment_id = r.enrollment_id and status = 'pending' and seq > 1 and due_on + grace < today;
      perform public.notify_user(r.guardian_id, 'أُوقف الاشتراك مؤقتًا',
        'أُوقف اشتراكك مؤقتًا لتأخر قسط. يعود تلقائيًا فور تأكيد دفعه.',
        '/account/enrollments/' || r.enrollment_id);
      n_pause := n_pause + 1;
    end loop;
  end if;

  return jsonb_build_object('reminded', n_remind, 'late', n_late, 'paused', n_pause);
end;
$$;


--
-- Name: program_outline(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.program_outline(p_program uuid) RETURNS TABLE(session_position integer, domain public.content_domain, title text, main_goal text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select ps.position as session_position, ps.domain, ps.title, ps.main_goal
    from public.program_sessions ps
    join public.programs p on p.id = ps.program_id
   where p.id = p_program and p.is_active and ps.status = 'approved'
   order by ps.position
$$;


--
-- Name: program_plans_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.program_plans_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  approved_count integer;
begin
  new.updated_at := now();
  if new.is_active then
    select count(*) into approved_count
    from public.program_sessions ps
    where ps.program_id = new.program_id and ps.status = 'approved' and ps.position <= new.sessions_count;
    if approved_count < new.sessions_count then
      raise exception 'لا يمكن تفعيل خطة % جلسة: المنهج المعتمد % جلسة فقط', new.sessions_count, approved_count
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;


--
-- Name: promote_to_instructor(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.promote_to_instructor(p_user uuid, p_display_name text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  target record;
  name_clean text := btrim(coalesce(p_display_name, ''));
  new_id uuid;
begin
  if not (public.has_permission('canManageUsers') and public.has_permission('canManageInstructors')) then
    raise exception 'ليس لديك صلاحية إضافة المدربين' using errcode = '42501';
  end if;
  if char_length(name_clean) not between 2 and 120 then
    raise exception 'اكتب اسم المدرب (من حرفين)' using errcode = '23514';
  end if;

  select * into target from public.user_profiles where id = p_user for update;
  if not found or target.archived_at is not null then
    raise exception 'المستخدم غير موجود' using errcode = '23514';
  end if;
  if target.role is distinct from 'guardian' then
    raise exception 'يمكن ترقية حسابات أولياء الأمور فقط' using errcode = '23514';
  end if;
  if exists (select 1 from public.child_profiles where guardian_id = p_user)
     or exists (select 1 from public.enrollments where guardian_id = p_user) then
    raise exception 'هذا الحساب مرتبط بأبناء أو اشتراكات ولا يُرقّى إلى مدرب' using errcode = '23514';
  end if;

  update public.user_profiles set role = 'instructor' where id = p_user;
  insert into public.instructors (user_id, display_name, status)
  values (p_user, name_clean, 'pending_training')
  returning id into new_id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'promote_to_instructor', 'instructors', new_id::text, '{}'::jsonb);

  return new_id;
end;
$$;


--
-- Name: public_trainers(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.public_trainers() RETURNS TABLE(display_name text, bio text, specialties text[], years_experience integer, avatar_url text, domains text[])
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select i.display_name, i.bio, i.specialties, i.years_experience, i.avatar_url,
         coalesce((
           select array_agg(distinct a.domain::text order by a.domain::text)
           from public.trainer_accreditations a
           where a.instructor_id = i.id and a.status = 'approved'
         ), '{}')
  from public.instructors i
  where i.status = 'active' and i.profile_approved_at is not null
    and i.bio is not null
  order by i.profile_approved_at, i.display_name;
$$;


--
-- Name: public_workshop_sessions(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.public_workshop_sessions() RETURNS TABLE(id uuid, offering_id uuid, starts_at timestamp with time zone, duration_minutes integer, capacity integer, seats_left integer, price_egp numeric, host_name text, guest_name text, guest_bio text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select s.id, s.offering_id, s.starts_at, s.duration_minutes, s.capacity,
         greatest(s.capacity - public.workshop_seats_taken(s.id), 0), s.price_egp,
         coalesce(nullif(btrim(h.full_name), ''), s.host_name), s.guest_name, s.guest_bio
    from public.workshop_sessions s
    join public.offerings o on o.id = s.offering_id
    left join public.user_profiles h on h.id = s.host_id
   where s.status = 'scheduled' and s.starts_at > now() and o.status = 'published'
   order by s.starts_at;
$$;


--
-- Name: publish_weekly_report(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.publish_weekly_report(p_report uuid, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
  child_name text;
begin
  select * into r from public.weekly_reports where id = p_report for update;
  if not found then
    raise exception 'التقرير غير موجود' using errcode = '23514';
  end if;
  if not (
    (r.instructor_id is not null and r.instructor_id = public.my_instructor_id())
    or public.has_permission('canManageUsers')
  ) then
    raise exception 'لا تملك صلاحية نشر هذا التقرير' using errcode = '42501';
  end if;
  if r.status = 'published' then
    raise exception 'التقرير منشور بالفعل' using errcode = '23514';
  end if;
  if note_clean is not null and char_length(note_clean) > 2000 then
    raise exception 'التوصية طويلة جدًا' using errcode = '23514';
  end if;

  update public.weekly_reports
     set status = 'published', coach_note = note_clean, published_at = now(), published_by = auth.uid()
   where id = p_report;

  select full_name into child_name from public.child_profiles where id = r.child_id;
  perform public.notify_user(r.guardian_id, 'تقرير الأسبوع جاهز',
    'تقرير ' || coalesce(child_name, 'ابنك') || ' الأسبوعي متاح الآن.', '/account/reports');
end;
$$;


--
-- Name: quality_supervision_overview(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.quality_supervision_overview() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  cfg      jsonb := coalesce((select value from public.site_settings where key = 'quality.supervision'), '{}'::jsonb);
  ratio    integer := coalesce((cfg ->> 'traineesPerSupervisor')::integer, 8);
  first_n  integer := coalesce((cfg ->> 'firstSessionsReviewed')::integer, 4);
  pct      integer := coalesce((cfg ->> 'samplePercent')::integer, 10);
  trainers integer;
  sups     integer;
  rows_j   jsonb;
begin
  if not public.has_permission('canReviewQuality') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select count(*) into trainers from public.instructors where status = 'active';
  select count(*) into sups
    from public.user_profiles p
    join public.admin_roles r on r.id = p.admin_role_id
   where p.role = 'general_supervisor' and p.archived_at is null and p.suspended_at is null
     and 'canReviewQuality' = any (r.permissions);

  with done as (
    select s.instructor_id, s.id,
           row_number() over (partition by s.instructor_id order by s.scheduled_at, s.id) as rn,
           exists (select 1 from public.session_qa_reviews q where q.session_id = s.id) as reviewed
      from public.sessions s
     where s.status = 'completed' and s.instructor_id is not null
  ), per as (
    select i.id, i.display_name,
           count(d.id) as completed,
           count(d.id) filter (where d.rn <= first_n) as in_window,
           coalesce(bool_or(d.reviewed) filter (where d.rn <= first_n), false) as window_reviewed,
           count(d.id) filter (where d.rn > first_n) as after_window,
           count(d.id) filter (where d.rn > first_n and d.reviewed) as after_reviewed,
           count(d.id) filter (where d.reviewed) as reviewed_total
      from public.instructors i
      left join done d on d.instructor_id = i.id
     where i.status = 'active'
     group by i.id, i.display_name
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', per.id,
           'name', per.display_name,
           'completed', per.completed,
           'reviewedTotal', per.reviewed_total,
           'needsFirstReview', (per.in_window > 0 and not per.window_reviewed),
           'sampleOwed', greatest(0, ceil(per.after_window * pct / 100.0)::integer - per.after_reviewed),
           'absencesMonth', (select count(*) from public.instructor_absences a
                              where a.instructor_id = per.id
                                and date_trunc('month', a.original_scheduled_at at time zone 'Africa/Cairo')
                                  = date_trunc('month', now() at time zone 'Africa/Cairo')),
           'unjustifiedMonth', (select count(*) from public.instructor_absences a
                                 where a.instructor_id = per.id and not a.justified
                                   and date_trunc('month', a.original_scheduled_at at time zone 'Africa/Cairo')
                                     = date_trunc('month', now() at time zone 'Africa/Cairo'))
         ) order by per.display_name), '[]'::jsonb)
    into rows_j
    from per;

  return jsonb_build_object(
    'config', jsonb_build_object('traineesPerSupervisor', ratio, 'firstSessionsReviewed', first_n, 'samplePercent', pct),
    'trainers', trainers,
    'supervisors', sups,
    'supervisorsNeeded', ceil(trainers::numeric / ratio)::integer,
    'rows', rows_j
  );
end;
$$;


--
-- Name: record_child_protection_module(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_child_protection_module(p_instructor uuid, p_done boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  ins public.instructors;
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into ins from public.instructors where id = p_instructor;
  if not found then
    raise exception 'المدرب غير موجود' using errcode = '23514';
  end if;
  insert into public.trainer_safeguarding (instructor_id, module_completed_at, module_recorded_by)
  values (p_instructor, case when p_done then now() end, case when p_done then auth.uid() end)
  on conflict (instructor_id) do update
    set module_completed_at = excluded.module_completed_at, module_recorded_by = excluded.module_recorded_by, updated_at = now();
  if p_done then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'سُجّل إتمامك وحدة حماية الطفل.', '/instructor/path');
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'child_protection_module_recorded', 'instructor', p_instructor::text, jsonb_build_object('done', p_done));
end;
$$;


--
-- Name: record_gateway_installment_payment(text, text, uuid, bigint, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_gateway_installment_payment(p_event_id text, p_event_type text, p_installment uuid, p_amount_minor bigint, p_session_id text, p_payload jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i record;
  e record;
  v_outcome text;
begin
  if auth.uid() is not null then
    raise exception 'للخدمة فقط' using errcode = '42501';
  end if;
  if exists (select 1 from public.payment_events where event_id = p_event_id) then
    return jsonb_build_object('outcome', 'duplicate');
  end if;

  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found then
    insert into public.payment_events (event_id, event_type, outcome, payload)
    values (p_event_id, p_event_type, 'installment_not_found', p_payload);
    return jsonb_build_object('outcome', 'installment_not_found');
  end if;
  select * into e from public.enrollments where id = i.enrollment_id for update;

  if p_event_type <> 'checkout.session.completed' then
    v_outcome := 'ignored_event';
  elsif i.status in ('paid', 'cancelled') then
    v_outcome := 'already_settled';
  elsif p_amount_minor is distinct from (i.amount * 100)::bigint then
    v_outcome := 'amount_mismatch';
  else
    v_outcome := 'paid';
    if i.seq = 1 then
      -- التفعيل يمر بمزامنة القسط الأول (تعلّم مدفوعًا) ثم تُوسَم بيانات البوابة.
      update public.enrollments set status = 'active' where id = e.id and status in ('pending_payment', 'awaiting_verification');
      update public.enrollment_installments
         set provider = 'xpay', provider_ref = nullif(p_session_id, ''), status = 'paid',
             paid_at = coalesce(paid_at, now())
       where id = i.id;
    else
      update public.enrollment_installments
         set status = 'paid', provider = 'xpay', provider_ref = nullif(p_session_id, ''),
             paid_at = now(), caused_pause = false
       where id = i.id;
      if i.caused_pause and e.status = 'paused'
         and not exists (select 1 from public.enrollment_installments o
                          where o.enrollment_id = e.id and o.id <> i.id and o.caused_pause and o.status <> 'paid') then
        update public.enrollments set status = 'active' where id = e.id;
      end if;
    end if;
    perform public.notify_user(e.guardian_id, 'تم استلام دفعتك',
      'استلمنا دفعتك بنجاح وشكرًا لك.', '/account/enrollments/' || e.id);
  end if;

  insert into public.payment_events (event_id, event_type, installment_id, outcome, payload)
  values (p_event_id, p_event_type, i.id, v_outcome, p_payload);
  return jsonb_build_object('outcome', v_outcome);
end;
$$;


--
-- Name: record_guardian_consents(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_guardian_consents(p_version text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الموافقات لولي الأمر فقط' using errcode = '42501';
  end if;
  if char_length(v) not between 1 and 40 then
    raise exception 'نسخة النص غير صالحة' using errcode = '23514';
  end if;

  insert into public.guardian_consents (guardian_id, kind, version)
  select auth.uid(), k, v from unnest(array['terms', 'privacy', 'child_protection', 'guardian_authority']) as k
  on conflict (guardian_id, kind, version) do nothing;
end;
$$;


--
-- Name: record_signup_attribution(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_signup_attribution() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_source   text := public.attr_clean(new.raw_user_meta_data ->> 'attr_source');
  v_medium   text := public.attr_clean(new.raw_user_meta_data ->> 'attr_medium');
  v_campaign text := public.attr_clean(new.raw_user_meta_data ->> 'attr_campaign');
  v_ref      text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'attr_ref', '')));
begin
  if v_source is null and v_medium is null and v_campaign is null and v_ref = '' then
    return new;
  end if;
  -- كود غير موجود (أو ذاتي) لا يُحفظ؛ نحفظ الوسوم وحدها.
  if v_ref <> '' and not exists (
    select 1 from public.referral_codes where code = v_ref and guardian_id <> new.id
  ) then
    v_ref := '';
  end if;
  if v_source is null and v_medium is null and v_campaign is null and v_ref = '' then
    return new;
  end if;
  insert into public.signup_attributions (user_id, source, medium, campaign, referral_code)
  values (new.id, v_source, v_medium, v_campaign, nullif(v_ref, ''))
  on conflict (user_id) do nothing;
  return new;
exception when others then
  raise warning 'record_signup_attribution: %', sqlerrm;
  return new;
end;
$$;


--
-- Name: record_trainer_step(uuid, text, text, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_trainer_step(p_instructor uuid, p_step text, p_status text, p_score integer DEFAULT NULL::integer, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  ord     constant text[] := array['initial_test', 'documents', 'interview', 'training', 'final_test', 'practice'];
  labels  constant text[] := array['الاختبار التقديمي', 'مراجعة المستندات', 'المقابلة', 'التدريب المشترك', 'الاختبار النهائي', 'التدريب العملي'];
  idx     integer := array_position(ord, p_step);
  ins     public.instructors;
  is_test boolean := p_step in ('initial_test', 'final_test');
  score_v integer := p_score;
  note_v  text := nullif(btrim(coalesce(p_note, '')), '');
  complete boolean;
  sg      public.trainer_safeguarding;
  i       integer;
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  if idx is null then
    raise exception 'مرحلة غير معروفة' using errcode = '23514';
  end if;
  if p_status not in ('pending', 'passed', 'failed') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if note_v is not null and char_length(note_v) > 500 then
    raise exception 'الملاحظة طويلة (500 حرف كحد أقصى)' using errcode = '23514';
  end if;
  select * into ins from public.instructors where id = p_instructor;
  if not found then
    raise exception 'المدرب غير موجود' using errcode = '23514';
  end if;
  if ins.pipeline_exempt then
    raise exception 'هذا المدرب سابق لمسار الاعتماد ولا يحتاج مراحله' using errcode = '23514';
  end if;

  if is_test and p_status <> 'pending' then
    if score_v is null or score_v not between 0 and 100 then
      raise exception 'أدخل درجة الاختبار من 0 إلى 100' using errcode = '23514';
    end if;
    if p_status = 'passed' and score_v < 70 then
      raise exception 'حد النجاح 70: الدرجة % لا تكفي', score_v using errcode = '23514';
    end if;
    if p_status = 'failed' and score_v >= 70 then
      raise exception 'الدرجة % ناجحة (حد النجاح 70)', score_v using errcode = '23514';
    end if;
  else
    score_v := null;
  end if;

  if p_step = 'training' and p_status = 'passed' then
    select * into sg from public.trainer_safeguarding where instructor_id = p_instructor;
    if not found or sg.charter_version is distinct from public.current_charter_version() then
      raise exception 'لا يُجتاز التدريب المشترك قبل توقيع المدرب ميثاق السلوك المهني' using errcode = '23514';
    end if;
    if sg.module_completed_at is null then
      raise exception 'لا يُجتاز التدريب المشترك قبل إتمام وحدة حماية الطفل' using errcode = '23514';
    end if;
  end if;

  if p_status = 'passed' then
    for i in 1 .. idx - 1 loop
      if not exists (select 1 from public.trainer_pipeline_steps
                      where instructor_id = p_instructor and step = ord[i] and status = 'passed') then
        raise exception 'أكمل مرحلة «%» أولًا', labels[i] using errcode = '23514';
      end if;
    end loop;
  else
    for i in idx + 1 .. 6 loop
      if exists (select 1 from public.trainer_pipeline_steps
                  where instructor_id = p_instructor and step = ord[i] and status = 'passed') then
        raise exception 'لا تُعاد مرحلة سبقت مرحلة «%» الناجحة', labels[i] using errcode = '23514';
      end if;
    end loop;
  end if;

  insert into public.trainer_pipeline_steps (instructor_id, step, status, score, note, recorded_by, recorded_at)
  values (p_instructor, p_step, p_status, score_v, note_v, auth.uid(), now())
  on conflict (instructor_id, step) do update
    set status = excluded.status, score = excluded.score, note = excluded.note,
        recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at;

  complete := public.trainer_pipeline_complete(p_instructor);
  if complete and ins.status = 'pending_training' then
    update public.instructors set status = 'pending_approval' where id = p_instructor;
  elsif not complete and ins.status = 'pending_approval' then
    update public.instructors set status = 'pending_training' where id = p_instructor;
  end if;

  if p_status = 'passed' then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'اجتزت مرحلة «' || labels[idx] || '».' ||
      case when complete then ' اكتملت مراحلك وتنتظر قرار الاعتماد النهائي.' else '' end,
      '/instructor/path');
  elsif p_status = 'failed' then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'لم تُجتز مرحلة «' || labels[idx] || '». ستتواصل معك الإدارة بالخطوة التالية.', '/instructor/path');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'trainer_step_recorded', 'instructor', p_instructor::text,
          jsonb_build_object('step', p_step, 'status', p_status, 'score', score_v));
end;
$$;


--
-- Name: redeem_member_link(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.redeem_member_link(p_code text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid      uuid := auth.uid();
  r        jsonb := public.resolve_member_link_code(p_code);
  child_id uuid;
begin
  if r ->> 'status' <> 'ok' then
    return jsonb_build_object('status', r ->> 'status');
  end if;

  perform set_config('raed.member_link', 'on', true);
  insert into public.child_profiles (guardian_id, full_name, birth_date, account_profile_id)
  values (uid, r ->> 'member_name', (r ->> 'birth_date')::date, (r ->> 'member_id')::uuid)
  returning id into child_id;
  perform set_config('raed.member_link', 'off', true);

  update public.member_link_codes
     set used_at = now(), used_by = uid
   where id = (r ->> 'code_id')::uuid;

  insert into public.notifications (recipient_id, title, message, link)
  values ((r ->> 'member_id')::uuid, 'تم ربط حسابك بولي أمرك',
          'يستطيع ولي أمرك الآن الاشتراك في البرنامج ومتابعة تقدّمك. ابدأ من لوحتك.', '/student');

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (uid, 'member_linked', 'child_profile', child_id::text,
          jsonb_build_object('member_id', r ->> 'member_id'));

  return jsonb_build_object('status', 'ok', 'child_id', child_id);
end;
$$;


--
-- Name: register_ad_click(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_ad_click(p_ad uuid, p_placement text DEFAULT NULL::text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_link text;
  v_placements text[];
  v_day date := (now() at time zone 'Africa/Cairo')::date;
  v_slot text;
begin
  update public.ads
     set click_count = click_count + 1
   where id = p_ad
     and is_active
     and (starts_at is null or starts_at <= now())
     and (ends_at is null or ends_at > now())
  returning link_url, placements into v_link, v_placements;

  if not found then
    return null;
  end if;

  v_slot := case when p_placement = any (v_placements) then p_placement else 'other' end;
  insert into public.ad_stats_daily as s (ad_id, day, placement, clicks)
  values (p_ad, v_day, v_slot, 1)
  on conflict (ad_id, day, placement)
  do update set clicks = s.clicks + 1;

  return v_link;
end;
$$;


--
-- Name: register_ad_view(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_ad_view(p_ad uuid, p_placement text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_day date := (now() at time zone 'Africa/Cairo')::date;
begin
  if p_ad is null or p_placement is null then
    return;
  end if;
  insert into public.ad_stats_daily as s (ad_id, day, placement, impressions)
  select a.id, v_day, p_placement, 1
    from public.ads a
   where a.id = p_ad
     and p_placement = any (a.placements)
     and a.is_active
     and (a.starts_at is null or a.starts_at <= now())
     and (a.ends_at is null or a.ends_at > now())
  on conflict (ad_id, day, placement)
  do update set impressions = s.impressions + 1;
end;
$$;


--
-- Name: report_incident(uuid, public.incident_category, public.incident_severity, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.report_incident(p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s record;
  e record;
  role_name text;
  sev public.incident_severity;
  new_id uuid;
  officer uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  if role_name is null then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_description, ''))) < 10 then
    raise exception 'اكتب ما حدث في سطر أو اثنين على الأقل' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = s.enrollment_id;

  -- ⚠️ سلامة الطفل والقلق عليه دائمًا عاجلان: لا يقرر المُبلّغ ذلك (قد يقلّل من الخطر لعدم تأكده).
  sev := case when p_category in ('child_safety', 'wellbeing_concern') then 'urgent' else p_severity end;
  officer := case when sev = 'urgent' then public.safeguarding_officer() end;

  insert into public.session_incidents
    (session_id, enrollment_id, child_id, reporter_id, reporter_role, category, severity, description, handler_id)
  values (p_session, s.enrollment_id, e.child_id, auth.uid(), role_name, p_category, sev, btrim(p_description), officer)
  returning id into new_id;

  perform public.notify_staff('canManageIncidents',
    case when sev = 'urgent' then 'بلاغ عاجل' else 'بلاغ جديد' end,
    'وصل بلاغ عن جلسة ويحتاج متابعة.', '/admin/incidents');
  -- المسؤول يُشعَر مباشرة إن كان لا يصله إشعار الإداريين (سُحبت صلاحيته بعد تعيينه).
  if officer is not null and not exists (
    select 1 from public.user_profiles p left join public.admin_roles r on r.id = p.admin_role_id
     where p.id = officer
       and (p.role = 'super_admin' or (p.role = 'general_supervisor' and 'canManageIncidents' = any (coalesce(r.permissions, '{}'))))
  ) then
    perform public.notify_user(officer, 'بلاغ عاجل بانتظارك', 'أُسند إليك بلاغ عاجل لحماية الطفل.', '/admin/incidents');
  end if;
  return new_id;
end;
$$;


--
-- Name: request_data_action(text, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_data_action(p_kind text, p_child uuid, p_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الطلب لولي الأمر فقط' using errcode = '42501';
  end if;
  if p_kind not in ('delete_account', 'delete_child', 'export_data') then
    raise exception 'نوع الطلب غير صالح' using errcode = '23514';
  end if;
  if p_kind = 'delete_child' then
    if p_child is null or not exists (
      select 1 from public.child_profiles c where c.id = p_child and c.guardian_id = auth.uid()
    ) then
      raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
    end if;
  else
    p_child := null;
  end if;
  if note_clean is not null and char_length(note_clean) > 1000 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;

  begin
    insert into public.data_requests (requester_id, kind, child_id, note)
    values (auth.uid(), p_kind, p_child, note_clean)
    returning id into rid;
  exception when unique_violation then
    raise exception 'لديك طلب مفتوح من هذا النوع بالفعل، ونتابعه' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'طلب بيانات جديد', 'طلب حذف/تصدير بيانات من ولي أمر', '/admin/data-requests');
  return rid;
end;
$$;


--
-- Name: request_intro_session(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_intro_session(p_child uuid, p_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  child_name text;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'طلب الجلسة التعريفية لولي الأمر فقط' using errcode = '42501';
  end if;
  select full_name into child_name from public.child_profiles c
   where c.id = p_child and c.guardian_id = auth.uid() and c.archived_at is null;
  if not found then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if note_clean is not null and char_length(note_clean) > 500 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;
  if exists (select 1 from public.intro_sessions where child_id = p_child and status = 'completed') then
    raise exception 'أُجريت الجلسة التعريفية لهذا الابن من قبل' using errcode = '23514';
  end if;

  begin
    insert into public.intro_sessions (child_id, guardian_id, note)
    values (p_child, auth.uid(), note_clean) returning id into rid;
  exception when unique_violation then
    raise exception 'لديك طلب جلسة تعريفية مفتوح لهذا الابن' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'طلب جلسة تعريفية مجانية', child_name, '/admin/intake');
  return rid;
end;
$$;


--
-- Name: request_purchase(text, uuid, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_purchase(p_kind text, p_plan uuid DEFAULT NULL::uuid, p_session uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: request_session_change(uuid, timestamp with time zone, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_session_change(p_session uuid, p_proposed_at timestamp with time zone, p_reason text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s record;
  role_name text;
  used integer;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  if role_name is null then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'اكتب سبب التأجيل' using errcode = '23514';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null then
    raise exception 'لا يمكن تغيير موعد هذه الجلسة' using errcode = '23514';
  end if;
  if s.scheduled_at - now() < interval '24 hours' then
    raise exception 'تغيير الموعد يتطلب قبل الجلسة بـ24 ساعة على الأقل. للظروف الطارئة تواصل مع الدعم' using errcode = '23514';
  end if;
  if p_proposed_at < now() + interval '24 hours' or p_proposed_at > s.scheduled_at + interval '30 days' then
    raise exception 'الموعد المقترح يجب أن يكون بعد 24 ساعة على الأقل وخلال 30 يومًا من الموعد الأصلي' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_change_requests where session_id = p_session and status = 'pending') then
    raise exception 'يوجد طلب تغيير موعد معلّق لهذه الجلسة' using errcode = '23514';
  end if;

  if role_name in ('guardian', 'student') then
    select count(*) into used
      from public.session_change_requests r
      join public.sessions x on x.id = r.session_id
     where x.enrollment_id = s.enrollment_id
       and r.requester_role in ('guardian', 'student')
       and r.status in ('pending', 'approved');
    if used >= 2 then
      raise exception 'استُنفدت مرتا تغيير الموعد المتاحتان في هذا التسجيل' using errcode = '23514';
    end if;
  end if;

  insert into public.session_change_requests (session_id, requester_id, requester_role, proposed_at, reason)
  values (p_session, auth.uid(), role_name, p_proposed_at, btrim(p_reason))
  returning id into new_id;

  perform public.notify_staff('canManageEnrollments', 'طلب تغيير موعد جلسة',
    'وصل طلب تغيير موعد جلسة ويحتاج قرارًا.', '/admin/session-changes');
  return new_id;
end;
$$;


--
-- Name: request_session_swap(uuid, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_session_swap(p_session uuid, p_target uuid, p_reason text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  me      uuid := public.my_instructor_id();
  s       public.sessions;
  partner public.sessions;
  cur     public.program_sessions;
  tgt     public.program_sessions;
  cap     integer;
  projected integer;
  why     text := btrim(coalesce(p_reason, ''));
  req_id  uuid;
  ins_name text;
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;
  if char_length(why) < 3 or char_length(why) > 500 then
    raise exception 'اكتب سببًا تربويًا مختصرًا (3 إلى 500 حرف).' using errcode = '23514';
  end if;

  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (s.scheduled_at is not null and s.scheduled_at <= now()) then
    raise exception 'لا يمكن تكييف جلسة بدأت أو انتهت' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_swap_requests where status = 'pending'
              and (session_id in (s.id) or partner_session_id = s.id)) then
    raise exception 'لهذه الجلسة طلب معلّق بالفعل' using errcode = '23514';
  end if;

  select * into cur from public.program_sessions where id = s.program_session_id;
  if not found then
    raise exception 'جلسة المنهج الحالية غير معروفة' using errcode = '23514';
  end if;
  select * into tgt from public.program_sessions where id = p_target;
  if not found or tgt.status <> 'approved' or tgt.program_id <> cur.program_id or tgt.id = cur.id then
    raise exception 'البديل يجب أن يكون جلسة معتمدة أخرى من المنهج نفسه' using errcode = '23514';
  end if;
  if tgt.domain <> cur.domain then
    raise exception 'البديل يجب أن يكون من المحور نفسه' using errcode = '23514';
  end if;

  select * into partner from public.sessions
   where enrollment_id = s.enrollment_id and program_session_id = tgt.id limit 1;
  if found then
    -- الهدف تحمله جلسة أخرى في الاشتراك: تبديل مواضع المحتوى بين جلستين مفتوحتين لهذا المدرب
    if partner.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (partner.scheduled_at is not null and partner.scheduled_at <= now()) then
      raise exception 'جلسة البديل أُنجزت أو بدأت فلا تُبدَّل' using errcode = '23514';
    end if;
    if partner.instructor_id is distinct from me then
      raise exception 'جلسة البديل ليست لك' using errcode = '42501';
    end if;
    if exists (select 1 from public.session_swap_requests where status = 'pending'
                and (session_id = partner.id or partner_session_id = partner.id)) then
      raise exception 'جلسة البديل عليها طلب معلّق' using errcode = '23514';
    end if;
  end if;

  select floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer into cap
    from public.enrollments e join public.program_plans pl on pl.id = e.plan_id where e.id = s.enrollment_id;
  projected := public.swap_projected_changes(s.enrollment_id, s.id, tgt.id, partner.id, case when partner.id is not null then cur.id end);
  if projected > coalesce(cap, 0) then
    raise exception 'تجاوز حد التكييف لهذه الخطة (% من %)', projected, coalesce(cap, 0) using errcode = '23514';
  end if;

  insert into public.session_swap_requests
    (session_id, partner_session_id, enrollment_id, instructor_id, kind, from_program_session_id, to_program_session_id, reason)
  values (s.id, partner.id, s.enrollment_id, me, case when partner.id is null then 'replace' else 'reorder' end, cur.id, tgt.id, why)
  returning id into req_id;

  select display_name into ins_name from public.instructors where id = me;
  perform public.notify_staff('canReviewQuality', 'طلب تكييف جلسة',
    'المدرب «' || coalesce(ins_name, '') || '» يقترح ' || case when partner.id is null then 'استبدال' else 'تبديل موضع' end
    || ' جلسة «' || cur.title || '» بجلسة «' || tgt.title || '».', '/admin/quality');
  return req_id;
end;
$$;


--
-- Name: resolve_member_link_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.resolve_member_link_code(p_code text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid     uuid := auth.uid();
  norm    text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  rec     public.member_link_codes;
  mp      public.user_profiles;
  fails   int;
  hit     boolean;
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = uid and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الربط لولي الأمر فقط' using errcode = '42501';
  end if;

  select count(*) into fails from public.link_code_attempts
   where guardian_id = uid and attempted_at > now() - interval '1 hour';
  if fails >= 8 then
    return jsonb_build_object('status', 'throttled');
  end if;

  select * into rec from public.member_link_codes where code = norm and used_at is null;
  hit := found;
  if not hit or rec.expires_at < now() then
    insert into public.link_code_attempts (guardian_id) values (uid);
    return jsonb_build_object('status', case when hit then 'expired' else 'invalid' end);
  end if;

  select * into mp from public.user_profiles where id = rec.member_id;
  if mp.id is null or mp.role <> 'member' or mp.archived_at is not null
     or mp.suspended_at is not null or mp.birth_date is null
     or date_part('year', age(current_date, mp.birth_date)) not between 15 and 18 then
    insert into public.link_code_attempts (guardian_id) values (uid);
    return jsonb_build_object('status', 'invalid');
  end if;

  if exists (select 1 from public.child_profiles c where c.account_profile_id = mp.id and c.archived_at is null) then
    return jsonb_build_object('status', 'already_linked');
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'code_id', rec.id,
    'member_id', mp.id,
    'member_name', mp.full_name,
    'birth_date', mp.birth_date,
    'age', date_part('year', age(current_date, mp.birth_date))::int
  );
end;
$$;


--
-- Name: review_profile_request(uuid, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.review_profile_request(p_request uuid, p_approve boolean, p_feedback text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r public.instructor_profile_requests;
  ins public.instructors;
  v_fb text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into r from public.instructor_profile_requests where id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'الطلب غير موجود أو سبقت مراجعته' using errcode = '23514';
  end if;
  select * into ins from public.instructors where id = r.instructor_id;

  if p_approve then
    update public.instructors
       set bio = r.bio, specialties = r.specialties, years_experience = r.years_experience,
           avatar_url = coalesce(r.avatar_url, avatar_url), profile_approved_at = now()
     where id = r.instructor_id;
  elsif v_fb is null or char_length(v_fb) < 5 then
    raise exception 'اكتب سبب الرفض ليعدّل المدرب ملفه' using errcode = '23514';
  end if;

  update public.instructor_profile_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_feedback = v_fb, reviewed_by = auth.uid(), reviewed_at = now()
   where id = r.id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), case when p_approve then 'approve_profile' else 'reject_profile' end,
          'instructor', r.instructor_id::text, jsonb_build_object('request', r.id));

  insert into public.notifications (recipient_id, title, message, link)
  values (ins.user_id,
          case when p_approve then 'اعتُمد ملفك العام' else 'ملفك العام يحتاج تعديلًا' end,
          case when p_approve then 'يظهر ملفك الآن لزوار رائد.'
               else 'ملاحظة الإدارة: ' || v_fb end,
          '/instructor/profile');
end;
$$;


--
-- Name: safeguarding_officer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.safeguarding_officer() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select p.id
    from public.site_settings s
    join public.user_profiles p on p.id::text = s.value ->> 'officerId'
   where s.key = 'safeguarding' and p.archived_at is null and p.suspended_at is null
$$;


--
-- Name: send_coach_message(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_coach_message(p_enrollment uuid, p_body text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  body_clean text := btrim(coalesce(p_body, ''));
  wk date := public.cairo_week_start(public.cairo_today());
  existing record;
  msg_id uuid;
  child_account uuid;
begin
  select en.id, en.child_id, en.status, en.instructor_id into e
    from public.enrollments en where en.id = p_enrollment;
  if not found or e.instructor_id is null or e.instructor_id is distinct from public.my_instructor_id() then
    raise exception 'هذه الرسالة لمدرب الاشتراك فقط' using errcode = '42501';
  end if;
  if e.status <> 'active' then
    raise exception 'لا يمكن إرسال رسالة إلا لاشتراك فعّال' using errcode = '23514';
  end if;
  if char_length(body_clean) < 1 then
    raise exception 'اكتب نص الرسالة' using errcode = '23514';
  end if;
  if char_length(body_clean) > 500 then
    raise exception 'الرسالة طويلة (الحد 500 حرف)' using errcode = '23514';
  end if;
  if public.contains_contact_info(body_clean) then
    raise exception 'لا تضع أرقام هاتف أو روابط أو حسابات تواصل في رسالة الطفل' using errcode = '23514';
  end if;

  select * into existing from public.coach_messages where enrollment_id = p_enrollment and week_start = wk for update;
  if found and existing.hidden_at is not null then
    raise exception 'أخفت الإدارة رسالة هذا الأسبوع، لا يمكن تعديلها' using errcode = '23514';
  end if;

  if found then
    update public.coach_messages set body = body_clean, read_at = null where id = existing.id;
    return existing.id;
  end if;

  insert into public.coach_messages (enrollment_id, child_id, instructor_id, week_start, body)
  values (p_enrollment, e.child_id, e.instructor_id, wk, body_clean)
  returning id into msg_id;

  select account_profile_id into child_account from public.child_profiles where id = e.child_id;
  perform public.notify_user(child_account, 'رسالة جديدة من مدربك', 'مدربك كتب لك رسالة هذا الأسبوع.', '/student/message');
  return msg_id;
end;
$$;


--
-- Name: send_session_reminders(interval); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_session_reminders(p_window interval DEFAULT '24:00:00'::interval) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  r record;
  v_count integer := 0;
  v_first text;
  v_when text;
begin
  for r in
    select s.id, s.scheduled_at, e.guardian_id, c.full_name, c.account_profile_id,
           i.user_id as instructor_user
      from public.sessions s
      join public.enrollments e on e.id = s.enrollment_id
      join public.child_profiles c on c.id = e.child_id
      left join public.instructors i on i.id = s.instructor_id
     where s.status in ('scheduled', 'confirmed')
       and s.reminder_sent_at is null
       and s.scheduled_at > now()
       and s.scheduled_at <= now() + p_window
       and e.status = 'active'
     order by s.scheduled_at
       for update of s skip locked
  loop
    v_first := split_part(btrim(r.full_name), ' ', 1);
    v_when := to_char(r.scheduled_at at time zone 'Africa/Cairo', 'YYYY-MM-DD')
              || ' الساعة ' || to_char(r.scheduled_at at time zone 'Africa/Cairo', 'HH24:MI')
              || ' بتوقيت القاهرة';

    perform public.notify_user(r.guardian_id, 'تذكير بجلسة قريبة',
      'جلسة ' || v_first || ' الفردية يوم ' || v_when || '. ادخل من صفحة الجلسات قبل الموعد بدقائق.',
      '/account/sessions');
    perform public.notify_user(r.account_profile_id, 'جلستك قريبة',
      'جلستك مع مدربك يوم ' || v_when || '. جهّز مكانًا هادئًا وادخل قبل الموعد بدقائق.',
      '/student');
    perform public.notify_user(r.instructor_user, 'تذكير بجلسة قريبة',
      'لديك جلسة مع ' || v_first || ' يوم ' || v_when || '.',
      '/instructor/sessions');

    update public.sessions set reminder_sent_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;


--
-- Name: send_trainer_message(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text DEFAULT 'message'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  who text;
  body_clean text := btrim(coalesce(p_body, ''));
  msg_id uuid;
  child_name text;
  instructor_user uuid;
begin
  select en.id, en.guardian_id, en.child_id, en.status, en.instructor_id into e
    from public.enrollments en where en.id = p_enrollment;
  if not found then
    raise exception 'الاشتراك غير موجود' using errcode = '23514';
  end if;

  if e.guardian_id = auth.uid() then
    who := 'guardian';
  elsif e.instructor_id is not null and e.instructor_id = public.my_instructor_id() then
    who := 'instructor';
  else
    raise exception 'لا تملك صلاحية المراسلة في هذا الاشتراك' using errcode = '42501';
  end if;

  if p_kind not in ('message', 'meeting_request') then
    raise exception 'نوع الرسالة غير صالح' using errcode = '23514';
  end if;
  if p_kind = 'meeting_request' and who <> 'guardian' then
    raise exception 'طلب اللقاء من ولي الأمر فقط' using errcode = '23514';
  end if;
  if e.status not in ('active', 'paused') then
    raise exception 'المراسلة متاحة لاشتراك فعّال فقط' using errcode = '23514';
  end if;
  if e.instructor_id is null then
    raise exception 'لم يُسنَد مدرب لهذا الاشتراك بعد' using errcode = '23514';
  end if;
  if char_length(body_clean) < 1 then
    raise exception 'اكتب نص الرسالة' using errcode = '23514';
  end if;
  if char_length(body_clean) > 1000 then
    raise exception 'الرسالة طويلة (الحد 1000 حرف)' using errcode = '23514';
  end if;
  if public.contains_contact_info(body_clean) then
    raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل في الرسالة' using errcode = '23514';
  end if;
  -- حدّ يومي لكل طرف في الاشتراك (يمنع الإغراق)
  if (select count(*) from public.trainer_messages m
       where m.enrollment_id = p_enrollment and m.sender = who and m.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'بلغت الحد اليومي للرسائل، حاول غدًا' using errcode = '23514';
  end if;

  insert into public.trainer_messages (enrollment_id, guardian_id, instructor_id, sender, kind, body)
  values (p_enrollment, e.guardian_id, e.instructor_id, who, p_kind, body_clean)
  returning id into msg_id;

  select full_name into child_name from public.child_profiles where id = e.child_id;
  if who = 'guardian' then
    select user_id into instructor_user from public.instructors where id = e.instructor_id;
    perform public.notify_user(instructor_user,
      case when p_kind = 'meeting_request' then 'طلب لقاء من ولي أمر' else 'رسالة جديدة من ولي أمر' end,
      'بخصوص ' || coalesce(child_name, 'طالبك') || '.', '/instructor/messages/' || p_enrollment);
  else
    perform public.notify_user(e.guardian_id, 'رسالة جديدة من مدرب ' || coalesce(child_name, 'ابنك'),
      'ردّ مدرب ' || coalesce(child_name, 'ابنك') || ' متاح الآن.', '/account/messages/' || p_enrollment);
  end if;
  return msg_id;
end;
$$;


--
-- Name: session_adaptation_usage(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.session_adaptation_usage(p_session uuid) RETURNS TABLE(used integer, cap integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select public.swap_projected_changes(s.enrollment_id, null, null, null, null),
         floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer
    from public.sessions s
    join public.enrollments e on e.id = s.enrollment_id
    join public.program_plans pl on pl.id = e.plan_id
   where s.id = p_session
     and (s.instructor_id = public.my_instructor_id() or public.has_permission('canReviewQuality'))
$$;


--
-- Name: session_incidents_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.session_incidents_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();
  if auth.uid() is null then return new; end if;

  if new.id is distinct from old.id or new.session_id is distinct from old.session_id
     or new.enrollment_id is distinct from old.enrollment_id or new.child_id is distinct from old.child_id
     or new.reporter_id is distinct from old.reporter_id or new.reporter_role is distinct from old.reporter_role
     or new.category is distinct from old.category or new.severity is distinct from old.severity
     or new.description is distinct from old.description or new.created_at is distinct from old.created_at then
    raise exception 'يمكن تعديل حالة البلاغ وملاحظة الحل فقط' using errcode = '42501';
  end if;

  if (new.referral_level is distinct from old.referral_level or new.referral_note is distinct from old.referral_note
      or new.triaged_by is distinct from old.triaged_by or new.triaged_at is distinct from old.triaged_at
      or new.guardian_informed_at is distinct from old.guardian_informed_at or new.handler_id is distinct from old.handler_id)
     and coalesce(current_setting('raed.triage_rpc', true), '') <> 'on' then
    raise exception 'الإحالة والتصنيف من شاشة البلاغ فقط (تُوثَّق باسم من قرّر)' using errcode = '42501';
  end if;

  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_by := auth.uid();
    new.resolved_at := now();
  elsif new.status <> 'resolved' then
    new.resolved_by := null;
    new.resolved_at := null;
  end if;
  return new;
end;
$$;


--
-- Name: session_party_role(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.session_party_role(p_session uuid) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select case
    when s.instructor_id is not null and s.instructor_id = public.my_instructor_id() then 'instructor'
    when e.guardian_id = auth.uid() then 'guardian'
    when exists (select 1 from public.child_profiles c where c.id = e.child_id and c.account_profile_id = auth.uid()) then 'student'
  end
  from public.sessions s join public.enrollments e on e.id = s.enrollment_id
  where s.id = p_session
$$;


--
-- Name: sessions_reset_reminder(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sessions_reset_reminder() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
begin
  if new.scheduled_at is distinct from old.scheduled_at then
    new.reminder_sent_at := null;
  end if;
  return new;
end;
$$;


--
-- Name: set_recording_consent(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_recording_consent(p_enrollment uuid, p_grant boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
  enabled boolean;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select id, guardian_id, status into e from public.enrollments where id = p_enrollment;
  if not found or e.guardian_id is distinct from auth.uid() then
    raise exception 'الاشتراك غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if p_grant is null then
    raise exception 'قيمة غير صالحة' using errcode = '23514';
  end if;
  if p_grant then
    select coalesce((value ->> 'enabled')::boolean, false) into enabled
      from public.site_settings where key = 'sessions.recording';
    if not coalesce(enabled, false) then
      raise exception 'تسجيل الجلسات غير مفعّل حاليًا' using errcode = '23514';
    end if;
    if e.status = 'cancelled' then
      raise exception 'الاشتراك ملغى' using errcode = '23514';
    end if;
  end if;

  perform set_config('raed.recording_rpc', 'on', true);
  update public.enrollments
     set recording_consent_at = case when p_grant then now() else null end
   where id = p_enrollment;
  perform set_config('raed.recording_rpc', 'off', true);

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(),
          case when p_grant then 'recording_consent_granted' else 'recording_consent_withdrawn' end,
          'enrollments', p_enrollment::text, '{}'::jsonb);
end;
$$;


--
-- Name: site_texts_audit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.site_texts_audit() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if tg_op = 'INSERT' or new.value is distinct from old.value or new.is_active is distinct from old.is_active then
    insert into public.site_text_versions (key, value, is_active, changed_by)
      values (new.key, new.value, new.is_active, auth.uid());
  end if;
  return new;
end;
$$;


--
-- Name: split_installments(numeric, numeric[], date, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.split_installments(p_total numeric, p_percents numeric[], p_first date, p_interval integer) RETURNS TABLE(seq integer, amount numeric, due_on date)
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public'
    AS $$
declare
  n integer := cardinality(p_percents);
  acc numeric := 0;
  a numeric;
  i integer;
begin
  for i in 1..n loop
    if i < n then a := round(p_total * p_percents[i] / 100, 2); acc := acc + a;
    else a := p_total - acc;
    end if;
    seq := i; amount := a; due_on := p_first + (i - 1) * p_interval;
    return next;
  end loop;
end;
$$;


--
-- Name: start_independent_member(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.start_independent_member() RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  uid  uuid := auth.uid();
  mp   public.user_profiles;
  cid  uuid;
begin
  select * into mp from public.user_profiles
   where id = uid and role = 'member' and archived_at is null and suspended_at is null;
  if mp.id is null then
    raise exception 'المسار المستقل لحساب «مستخدم» فقط' using errcode = '42501';
  end if;
  if mp.birth_date is null or date_part('year', age(current_date, mp.birth_date)) < 18 then
    raise exception 'المسار المستقل لمن بلغ 18 سنة. اطلب من ولي أمرك ربط حسابك بالكود.' using errcode = '23514';
  end if;
  if exists (select 1 from public.child_profiles c where c.account_profile_id = uid and c.archived_at is null) then
    raise exception 'حسابك مرتبط بالفعل' using errcode = '23514';
  end if;

  perform set_config('raed.member_link', 'on', true);
  insert into public.child_profiles (guardian_id, full_name, birth_date, account_profile_id)
  values (uid, mp.full_name, mp.birth_date, uid)
  returning id into cid;
  perform set_config('raed.member_link', 'off', true);

  delete from public.member_link_codes where member_id = uid and used_at is null;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (uid, 'member_independent_started', 'child_profile', cid::text, '{}'::jsonb);

  return cid;
end;
$$;


--
-- Name: submit_challenge_answer(uuid, jsonb, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_challenge_answer(p_assignment uuid, p_response jsonb, p_time_ms integer DEFAULT NULL::integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  a record;
  item record;
  k record;
  ids text[];
  ok boolean;
  pts integer;
  v_slot text;
  today date := public.cairo_today();
  win integer := (public.engagement_config() ->> 'windowDays')::integer;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;

  select * into a from public.challenge_assignments where id = p_assignment for update;
  if not found or not public.can_answer_for_child(a.child_id) then
    raise exception 'هذا التحدي غير متاح لك' using errcode = '42501';
  end if;
  if a.status = 'answered' then
    raise exception 'تمت الإجابة عن هذا التحدي من قبل' using errcode = '23514';
  end if;
  if a.assigned_for > today or a.assigned_for < today - (win - 1) then
    raise exception 'انتهى وقت هذا التحدي' using errcode = '23514';
  end if;

  select * into item from public.challenge_items where id = a.item_id;
  select * into k from public.challenge_answer_keys where item_id = a.item_id;
  select array_agg(o ->> 'id') into ids from jsonb_array_elements(item.options) o;

  if item.type = 'sequence' then
    if jsonb_typeof(p_response -> 'order') is distinct from 'array'
       or (select array_agg(v order by v) from jsonb_array_elements_text(p_response -> 'order') v)
          is distinct from (select array_agg(x order by x) from unnest(ids) x) then
      raise exception 'ترتيب غير صالح' using errcode = '23514';
    end if;
    ok := (p_response -> 'order') = (k.correct -> 'order');
  else
    if not ((p_response ->> 'choice') = any (ids)) then
      raise exception 'اختيار غير صالح' using errcode = '23514';
    end if;
    ok := (p_response ->> 'choice') = (k.correct ->> 'choice');
  end if;

  update public.challenge_assignments
     set status = 'answered', answered_at = now(), response = p_response,
         is_correct = ok, time_ms = p_time_ms
   where id = a.id;

  select da.slot into v_slot from public.daily_activities da where da.challenge_assignment_id = a.id;
  update public.daily_activities set status = 'done', completed_at = now() where challenge_assignment_id = a.id;

  -- النقاط على الإتمام لا على الصواب (لا تقييم سلبي للطفل)
  pts := public.grant_points(a.child_id, case when v_slot = 'review' then 'review_done' else 'daily_challenge' end,
                             'daily_challenge', a.id::text,
                             case when v_slot = 'review' then 'إتمام المراجعة' else 'إتمام التحدي اليومي' end);
  update public.challenge_assignments set points_awarded = pts where id = a.id;

  perform public.after_activity_done(a.child_id, a.assigned_for);

  return jsonb_build_object(
    'is_correct', ok,
    'points_awarded', pts,
    'total_points', (select coalesce(sum(points), 0) from public.points_ledger where child_id = a.child_id),
    'correct', k.correct,
    'explanation', k.explanation
  );
end;
$$;


--
-- Name: submit_coach_observation(uuid, jsonb, text, public.content_domain); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_coach_observation(p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain DEFAULT NULL::public.content_domain) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s record;
  rid uuid;
  sum_clean text := btrim(coalesce(p_summary, ''));
begin
  select * into s from public.intro_sessions where id = p_intro for update;
  if not found or s.instructor_id is null or s.instructor_id is distinct from public.my_instructor_id() then
    raise exception 'هذه الجلسة غير مسندة إليك' using errcode = '42501';
  end if;
  if s.status not in ('scheduled', 'completed') then
    raise exception 'الجلسة غير مجدولة' using errcode = '23514';
  end if;
  if s.scheduled_at > now() then
    raise exception 'لم يحن موعد الجلسة بعد' using errcode = '23514';
  end if;
  if char_length(sum_clean) not between 1 and 3000 then
    raise exception 'اكتب ملخص الملاحظات (حتى 3000 حرف)' using errcode = '23514';
  end if;
  if p_ratings is null or jsonb_typeof(p_ratings) <> 'object' or pg_column_size(p_ratings) > 8192 then
    raise exception 'تقييمات غير صالحة' using errcode = '23514';
  end if;

  insert into public.coach_observations (intro_session_id, child_id, instructor_id, version, ratings, summary, suggested_domain)
  values (p_intro, s.child_id, s.instructor_id, 'v1', p_ratings, sum_clean, p_domain)
  on conflict (intro_session_id) do update
    set ratings = excluded.ratings, summary = excluded.summary, suggested_domain = excluded.suggested_domain
  returning id into rid;

  if s.status = 'scheduled' then
    update public.intro_sessions set status = 'completed' where id = p_intro;
    perform public.notify_user(s.guardian_id, 'اكتملت الجلسة التعريفية',
      'شكرًا لحضوركم. يمكنكم الآن اختيار الباقة المناسبة.', '/account/enroll');
  end if;
  return rid;
end;
$$;


--
-- Name: submit_installment_receipt(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_installment_receipt(p_installment uuid, p_method text, p_path text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i record;
  e record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found then
    raise exception 'القسط غير موجود أو ليس لك' using errcode = '42501';
  end if;
  select * into e from public.enrollments where id = i.enrollment_id;
  if e.guardian_id is distinct from auth.uid() then
    raise exception 'القسط غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if i.seq = 1 or e.status not in ('active', 'paused') or i.status <> 'pending' then
    raise exception 'لا يمكن إرسال إيصال لهذا القسط الآن' using errcode = '23514';
  end if;
  if p_path is null or char_length(p_path) > 200
     or p_path not like auth.uid()::text || '/' || e.id::text || '/%' or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  update public.enrollment_installments
     set status = 'awaiting_verification', payment_method = p_method, receipt_path = p_path
   where id = p_installment;
  perform public.notify_staff('canConfirmPayments', 'إيصال قسط جديد',
    'وصل إيصال قسط ويحتاج مراجعة.', '/admin/enrollments');
end;
$$;


--
-- Name: submit_intake_assessment(uuid, text, jsonb, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_intake_assessment(p_child uuid, p_version text, p_ratings jsonb, p_goals text DEFAULT NULL::text, p_concerns text DEFAULT NULL::text, p_strengths text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الاستبيان لولي الأمر فقط' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.child_profiles c
     where c.id = p_child and c.guardian_id = auth.uid() and c.archived_at is null
  ) then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if char_length(v) not between 1 and 40 then
    raise exception 'نسخة الاستبيان غير صالحة' using errcode = '23514';
  end if;
  if p_ratings is null or jsonb_typeof(p_ratings) <> 'object' or pg_column_size(p_ratings) > 8192 then
    raise exception 'إجابات غير صالحة' using errcode = '23514';
  end if;

  insert into public.intake_assessments (child_id, guardian_id, version, ratings, goals, concerns, strengths)
  values (p_child, auth.uid(), v, p_ratings,
          nullif(btrim(coalesce(p_goals, '')), ''),
          nullif(btrim(coalesce(p_concerns, '')), ''),
          nullif(btrim(coalesce(p_strengths, '')), ''))
  on conflict (child_id, version) do update
    set ratings = excluded.ratings, goals = excluded.goals,
        concerns = excluded.concerns, strengths = excluded.strengths
  returning id into rid;
  return rid;
end;
$$;


--
-- Name: submit_join_request(text, text, text, text, date, text, text, text, text, integer, boolean, integer, text, public.age_band[], public.content_domain[], public.age_band[], text[], text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  email_clean text := lower(btrim(coalesce(p_email, '')));
begin
  if p_confirmed is not true then
    raise exception 'يلزم الإقرار بصحة البيانات' using errcode = '23514';
  end if;
  if p_birth_date is null or p_birth_date > (current_date - interval '21 years')::date then
    raise exception 'يشترط ألا يقل عمر المتقدم عن 21 سنة' using errcode = '23514';
  end if;
  if p_graduation_year is null or p_graduation_year > extract(year from current_date)::int then
    raise exception 'سنة التخرج غير صحيحة' using errcode = '23514';
  end if;
  -- بريد مسجّل كحساب: نمنع الطلب (تتولاه الإدارة بالترقية) برسالة عامة موحّدة مع حالة التكرار.
  if exists (select 1 from auth.users u where lower(u.email) = email_clean) then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end if;

  begin
    insert into public.join_requests (
      full_name, phone, email, city, birth_date, gender, degree, major, university, graduation_year,
      has_experience, experience_years, experience_description, experience_age_bands,
      domains, preferred_age_bands, tech_skills, signature_name
    ) values (
      btrim(p_full_name), btrim(p_phone), email_clean, btrim(p_city), p_birth_date, nullif(p_gender, ''),
      p_degree, btrim(p_major), btrim(p_university), p_graduation_year,
      p_has_experience, case when p_has_experience then p_experience_years end, nullif(btrim(coalesce(p_experience_description, '')), ''),
      coalesce(p_experience_age_bands, '{}'), p_domains, p_preferred_age_bands,
      coalesce(p_tech_skills, '{}'), btrim(p_signature_name)
    ) returning id into rid;
  exception when unique_violation then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end;

  perform public.notify_staff(
    'canManageInstructors', 'طلب انضمام مدرب جديد', btrim(p_full_name), '/admin/join-requests'
  );
end;
$$;


--
-- Name: submit_measurement(uuid, text, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  a      jsonb;
  it     public.measurement_items;
  v      integer;
  band   public.age_band;
  n      integer := 0;
  e      public.enrollments;
begin
  if auth.uid() is null or public.measurement_my_source(p_enrollment) is distinct from p_source then
    raise exception 'لا تملك الإجابة عن هذا المقياس.' using errcode = '42501';
  end if;
  if not public.measurement_point_open(p_enrollment, p_point) then
    raise exception 'هذه النقطة من القياس غير مفتوحة الآن.' using errcode = '23514';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) = 0 or jsonb_array_length(p_answers) > 300 then
    raise exception 'لا إجابات لحفظها.' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  for a in select * from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(a -> 'value') is distinct from 'number' or jsonb_typeof(a -> 'item') is distinct from 'string' then
      raise exception 'إجابة غير صالحة.' using errcode = '23514';
    end if;
    v := (a ->> 'value')::numeric::integer;
    if (a ->> 'value')::numeric <> v or v not between 1 and 4 then
      raise exception 'الإجابة من 1 إلى 4.' using errcode = '23514';
    end if;
    select * into it from public.measurement_items where id = (a ->> 'item')::uuid;
    if not found or it.status <> 'approved' or it.source <> p_source or it.age_band <> band
       or it.form <> public.measurement_form_for(p_point) then
      raise exception 'بند لا ينتمي لهذا المقياس.' using errcode = '23514';
    end if;
    insert into public.measurement_responses (enrollment_id, point, item_id, value, respondent_id)
    values (p_enrollment, p_point, it.id, v, auth.uid())
    on conflict (enrollment_id, point, item_id) do update
      set value = excluded.value, respondent_id = excluded.respondent_id, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end;
$$;


--
-- Name: submit_payment_receipt(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_payment_receipt(p_enrollment uuid, p_method text, p_path text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into e from public.enrollments where id = p_enrollment;
  if not found or e.guardian_id is distinct from auth.uid() then
    raise exception 'الاشتراك غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if e.status is distinct from 'pending_payment' then
    raise exception 'لا يمكن إرسال إيصال لهذا الاشتراك الآن' using errcode = '23514';
  end if;

  -- المسار يجب أن يكون داخل مجلد هذا الولي وهذا الاشتراك، والملف موجود فعلًا.
  if p_path is null
     or char_length(p_path) > 200
     or p_path not like auth.uid()::text || '/' || p_enrollment::text || '/%'
     or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  update public.enrollments
     set receipt_path = p_path, payment_method = p_method, status = 'awaiting_verification'
   where id = p_enrollment;

  perform public.notify_staff('canConfirmPayments', 'إيصال دفع جديد',
    'وصل إيصال دفع ويحتاج مراجعة.', '/admin/enrollments');
end;
$$;


--
-- Name: submit_profile_request(text, text[], integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_profile_request(p_bio text, p_specialties text[], p_years integer, p_avatar_url text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  ins public.instructors;
  v_specs text[];
  v_id uuid;
  v_admin record;
begin
  select * into ins from public.instructors where user_id = auth.uid();
  if not found then
    raise exception 'للمدربين فقط' using errcode = '42501';
  end if;

  -- تنظيف التخصصات: إزالة الفراغات والمكرر والفارغ.
  select coalesce(array_agg(s order by o), '{}') into v_specs
  from (
    select s, min(o) as o
    from (select btrim(x) as s, o from unnest(coalesce(p_specialties, '{}')) with ordinality as u(x, o)) q
    where s <> ''
    group by s
  ) d;

  if cardinality(v_specs) < 1 or cardinality(v_specs) > 6 then
    raise exception 'اذكر من تخصص واحد إلى ستة' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(v_specs) s where char_length(s) not between 2 and 40) then
    raise exception 'كل تخصص بين حرفين و40 حرفًا' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_bio, ''))) not between 40 and 800 then
    raise exception 'النبذة بين 40 و800 حرف' using errcode = '23514';
  end if;
  -- الصورة اختيارية (قرار المالك): بلا صورة يظهر أفاتار رائد، والصورة الحقيقية تمر بمراجعة الإدارة.

  update public.instructor_profile_requests
     set bio = btrim(p_bio), specialties = v_specs, years_experience = p_years,
         avatar_url = p_avatar_url, created_at = now()
   where instructor_id = ins.id and status = 'pending'
  returning id into v_id;

  if v_id is null then
    insert into public.instructor_profile_requests (instructor_id, bio, specialties, years_experience, avatar_url)
    values (ins.id, btrim(p_bio), v_specs, p_years, p_avatar_url)
    returning id into v_id;

    for v_admin in
      select p.id from public.user_profiles p
      left join public.admin_roles r on r.id = p.admin_role_id
      where p.archived_at is null and p.suspended_at is null
        and (p.role = 'super_admin' or 'canManageInstructors' = any (coalesce(r.permissions, '{}')))
    loop
      insert into public.notifications (recipient_id, title, message, link)
      values (v_admin.id, 'طلب مراجعة ملف مدرب',
              'أرسل ' || ins.display_name || ' ملفه العام للمراجعة.', '/admin/instructors');
    end loop;
  end if;
  return v_id;
end;
$$;


--
-- Name: submit_session_feedback(uuid, smallint, smallint, boolean, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_session_feedback(p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s record;
  e record;
  role_name text;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  -- ⚠️ `null not in (...)` = null (لا true)، فالفحص الصريح لـnull ضروري وإلا تجاوز غير الطرف الصلاحية.
  if role_name is null or role_name not in ('guardian', 'student') then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status <> 'completed' then
    raise exception 'يُفتح التقييم بعد اكتمال الجلسة' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = s.enrollment_id;

  begin
    insert into public.session_feedback (session_id, reviewer_id, from_role, understanding, comfort, wants_to_continue, comment)
    values (p_session, auth.uid(), role_name, p_understanding, p_comfort, p_wants_to_continue, nullif(btrim(coalesce(p_comment, '')), ''))
    returning id into new_id;
  exception when unique_violation then
    raise exception 'سبق إرسال التقييم لهذه الجلسة' using errcode = '23514';
  end;

  -- نقاط للطفل على تقييمه هو فقط.
  if role_name = 'student' then
    perform public.grant_points(e.child_id, 'session_feedback', 'session_feedback', p_session::text, 'تقييم الجلسة');
  end if;
  return new_id;
end;
$$;


--
-- Name: submit_session_report(uuid, text, text, smallint, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_session_report(p_session uuid, p_attendance text, p_objectives_met text DEFAULT NULL::text, p_participation smallint DEFAULT NULL::smallint, p_summary text DEFAULT NULL::text, p_home_recommendation text DEFAULT NULL::text, p_adaptation_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  s record;
  me uuid := public.my_instructor_id();
  report_id uuid;
  note text := nullif(btrim(coalesce(p_adaptation_note, '')), '');
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;

  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status in ('cancelled', 'unscheduled') or s.scheduled_at is null then
    raise exception 'لا يمكن كتابة تقرير لجلسة غير مجدولة أو ملغاة' using errcode = '23514';
  end if;
  if s.scheduled_at > now() then
    raise exception 'لا يمكن كتابة التقرير قبل موعد الجلسة' using errcode = '23514';
  end if;
  if p_attendance not in ('present', 'absent') then
    raise exception 'قيمة الحضور غير صحيحة' using errcode = '23514';
  end if;
  if note is not null and char_length(note) > 1000 then
    raise exception 'ملاحظة التكييف أطول من 1000 حرف' using errcode = '23514';
  end if;

  insert into public.session_reports
    (session_id, instructor_id, attendance, objectives_met, participation, summary, home_recommendation, adaptation_note)
  values
    (p_session, me, p_attendance,
     case when p_attendance = 'present' then p_objectives_met end,
     case when p_attendance = 'present' then p_participation end,
     p_summary, p_home_recommendation,
     case when p_attendance = 'present' then note end)
  on conflict (session_id) do update set
    attendance = excluded.attendance,
    objectives_met = excluded.objectives_met,
    participation = excluded.participation,
    summary = excluded.summary,
    home_recommendation = excluded.home_recommendation,
    adaptation_note = excluded.adaptation_note
  returning id into report_id;

  update public.sessions
     set status = (case when p_attendance = 'present' then 'completed' else 'missed_student' end)::public.session_status
   where id = p_session;

  if p_attendance = 'present' then
    perform public.grant_points(
      (select e.child_id from public.enrollments e where e.id = s.enrollment_id),
      'session_completed', 'session_completed', p_session::text, 'إكمال الجلسة');
  end if;

  return report_id;
end;
$$;


--
-- Name: submit_workshop_receipt(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_workshop_receipt(p_booking uuid, p_method text, p_path text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: suggest_instructors(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.suggest_instructors(p_enrollment uuid) RETURNS TABLE(instructor_id uuid, display_name text, slot_status text, has_conflict boolean, month_load integer, load_ok boolean)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $_$
declare
  e record;
  slot_dow integer;
  slot_min integer;
begin
  if not public.has_permission('canManageEnrollments') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then
    raise exception 'التسجيل غير موجود' using errcode = '23514';
  end if;
  if e.preferred_slot is not null
     and (e.preferred_slot ->> 'day') ~ '^[1-7]$'
     and (e.preferred_slot ->> 'time') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    slot_dow := (e.preferred_slot ->> 'day')::int;
    slot_min := extract(hour from (e.preferred_slot ->> 'time')::time)::int * 60
              + extract(minute from (e.preferred_slot ->> 'time')::time)::int;
  end if;

  return query
  with cand as (
    select i.id, i.display_name, i.weekly_schedule
    from public.instructors i
    where public.instructor_accredited_for_plan(i.id, e.plan_id)
  ),
  load as (
    select s.instructor_id as iid, count(*)::int as n
    from public.sessions s
    where s.status in ('pending', 'scheduled', 'confirmed')
      and s.scheduled_at >= now() and s.scheduled_at < now() + interval '30 days'
      and s.instructor_id in (select id from cand)
    group by s.instructor_id
  ),
  clash as (
    select distinct s.instructor_id as iid
    from public.sessions s
    where slot_dow is not null
      and s.status in ('pending', 'scheduled', 'confirmed')
      and s.scheduled_at >= now() and s.scheduled_at < now() + interval '35 days'
      and s.instructor_id in (select id from cand)
      and extract(isodow from (s.scheduled_at at time zone 'Africa/Cairo'))::int = slot_dow
      and abs(
            extract(hour from (s.scheduled_at at time zone 'Africa/Cairo'))::int * 60
            + extract(minute from (s.scheduled_at at time zone 'Africa/Cairo'))::int - slot_min
          ) < 40
  ),
  calc as (
    select c.id, c.display_name,
      case
        when slot_dow is null then 'no_slot'
        when jsonb_array_length(c.weekly_schedule) = 0 then 'no_schedule'
        when exists (
          select 1 from jsonb_array_elements(c.weekly_schedule) w
          where (w ->> 'day')::int = slot_dow
            and extract(hour from (w ->> 'from')::time)::int * 60 + extract(minute from (w ->> 'from')::time)::int <= slot_min
            and extract(hour from (w ->> 'to')::time)::int * 60 + extract(minute from (w ->> 'to')::time)::int >= slot_min + 40
        ) then 'fits'
        else 'outside'
      end as slot_status,
      (c.id in (select iid from clash)) as has_conflict,
      coalesce((select n from load where iid = c.id), 0) as month_load
    from cand c
  )
  select calc.id, calc.display_name, calc.slot_status, calc.has_conflict, calc.month_load,
         (calc.month_load + 4 <= 80) as load_ok
  from calc
  order by (calc.slot_status = 'fits' and not calc.has_conflict and calc.month_load + 4 <= 80) desc,
           calc.month_load asc, calc.display_name;
end;
$_$;


--
-- Name: swap_projected_changes(uuid, uuid, uuid, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.swap_projected_changes(p_enrollment uuid, p_a uuid, p_a_new uuid, p_b uuid, p_b_new uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select count(*)::integer
    from public.sessions s
    join public.program_sessions ps
      on ps.id = case when s.id = p_a then p_a_new when s.id = p_b then p_b_new else s.program_session_id end
   where s.enrollment_id = p_enrollment and ps.position <> s.position
$$;


--
-- Name: teen_answer_private(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.teen_answer_private(p_child uuid, p_item uuid) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  cfg jsonb;
  birth date;
  dom text;
begin
  select value into cfg from public.site_settings where key = 'privacy.teen';
  if cfg is null then
    cfg := '{"enabled": true, "fromAge": 13, "domains": ["psychological", "social", "religious"]}'::jsonb;
  end if;
  if jsonb_typeof(cfg -> 'enabled') is distinct from 'boolean' or (cfg ->> 'enabled')::boolean is not true then
    return false;
  end if;
  select c.birth_date into birth from public.child_profiles c where c.id = p_child;
  if birth is null
     or date_part('year', age(public.cairo_today(), birth)) < coalesce((cfg ->> 'fromAge')::numeric, 13) then
    return false;
  end if;
  select i.domain::text into dom from public.challenge_items i where i.id = p_item;
  return dom is not null and jsonb_typeof(cfg -> 'domains') = 'array' and (cfg -> 'domains') ? dom;
end;
$$;


--
-- Name: teen_domain_private(uuid, public.content_domain); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.teen_domain_private(p_child uuid, p_domain public.content_domain) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  cfg jsonb;
  birth date;
begin
  select value into cfg from public.site_settings where key = 'privacy.teen';
  if cfg is null then
    cfg := '{"enabled": true, "fromAge": 13, "domains": ["psychological", "social", "religious"]}'::jsonb;
  end if;
  if jsonb_typeof(cfg -> 'enabled') is distinct from 'boolean' or (cfg ->> 'enabled')::boolean is not true then
    return false;
  end if;
  select c.birth_date into birth from public.child_profiles c where c.id = p_child;
  if birth is null
     or date_part('year', age(public.cairo_today(), birth)) < coalesce((cfg ->> 'fromAge')::numeric, 13) then
    return false;
  end if;
  return jsonb_typeof(cfg -> 'domains') = 'array' and (cfg -> 'domains') ? p_domain::text;
end;
$$;


--
-- Name: touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;


--
-- Name: trainer_pipeline_complete(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trainer_pipeline_complete(p_instructor uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select (select count(*) from public.trainer_pipeline_steps
           where instructor_id = p_instructor and status = 'passed') = 6
$$;


--
-- Name: triage_incident(uuid, public.referral_level, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.triage_incident(p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean DEFAULT false) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  i record;
  e record;
  cfg jsonb;
  note text := btrim(coalesce(p_note, ''));
  inform boolean;
  stamp text;
begin
  if auth.uid() is null or not public.has_permission('canManageIncidents') then
    raise exception 'ليست لديك صلاحية إدارة البلاغات.' using errcode = '42501';
  end if;
  select * into i from public.session_incidents where id = p_incident for update;
  if not found then
    raise exception 'البلاغ غير موجود' using errcode = '23514';
  end if;
  if p_level is null then
    raise exception 'اختر درجة الإحالة' using errcode = '23514';
  end if;
  -- النفسية والخطر الوشيك تُوثَّقان دائمًا: ماذا فُعل ولمن أُحيلت.
  if p_level in ('psychological', 'imminent') and char_length(note) < 10 then
    raise exception 'اكتب ماذا فعلت ولمن أحلت الحالة (10 أحرف على الأقل)' using errcode = '23514';
  end if;
  if char_length(note) > 2000 then
    raise exception 'الملاحظة أطول من 2000 حرف' using errcode = '23514';
  end if;

  select value into cfg from public.site_settings where key = 'safeguarding';
  inform := coalesce(p_inform_guardian, false)
            or (p_level = 'imminent' and coalesce((cfg ->> 'notifyGuardianOnRed')::boolean, false));
  select * into e from public.enrollments where id = i.enrollment_id;

  stamp := to_char(now() at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI') || ' · ' ||
           case p_level when 'pedagogical' then 'تربوية' when 'psychological' then 'نفسية/سلوكية' else 'خطر وشيك' end;
  perform set_config('raed.triage_rpc', 'on', true);
  update public.session_incidents
     set referral_level = p_level,
         referral_note = case when note = '' then coalesce(referral_note, '') || case when referral_note is null then '' else E'\n' end || '[' || stamp || ']'
                              else coalesce(referral_note, '') || case when referral_note is null then '' else E'\n' end || '[' || stamp || '] ' || note end,
         triaged_by = auth.uid(),
         triaged_at = now(),
         handler_id = coalesce(handler_id, auth.uid()),
         status = case when status = 'open' then 'in_progress'::public.incident_status else status end,
         guardian_informed_at = case when inform and guardian_informed_at is null then now() else guardian_informed_at end
   where id = p_incident;
  perform set_config('raed.triage_rpc', 'off', true);

  -- إشعار ولي الأمر عام بلا تفاصيل: يطلب التواصل عبر المنصة فقط.
  if inform and i.guardian_informed_at is null then
    perform public.notify_user(e.guardian_id, 'رسالة مهمة من إدارة رائد',
      'نرجو التواصل مع إدارة رائد عبر المنصة بخصوص ابنكم. نحن في انتظاركم.', '/account');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'session_incidents', p_incident::text,
          jsonb_build_object('referral_level', p_level, 'guardian_informed', inform));
end;
$$;


--
-- Name: user_profiles_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.user_profiles_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;  -- الخادم أو اتصال إداري مباشر
  end if;

  if new.id is distinct from old.id then
    raise exception 'لا يمكن تغيير معرّف الحساب' using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     or new.admin_role_id is distinct from old.admin_role_id
     or new.suspended_at is distinct from old.suspended_at
     or new.suspension_reason is distinct from old.suspension_reason
     or new.archived_at is distinct from old.archived_at
     or new.birth_date is distinct from old.birth_date then

    if not public.has_permission('canManageUsers') then
      raise exception 'ليس لديك صلاحية تعديل الدور أو حالة الحساب أو تاريخ الميلاد' using errcode = '42501';
    end if;

    -- رفع أحد إلى مرتبة إدارية = للمدير العام وحده.
    if (new.role in ('general_supervisor', 'super_admin') and new.role is distinct from old.role)
       and not public.is_super_admin() then
      raise exception 'منح الأدوار الإدارية للمدير العام فقط' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;


--
-- Name: weekly_report_metrics(uuid, uuid, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.weekly_report_metrics(p_child uuid, p_enrollment uuid, p_week date) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  w_end date := p_week + 6;
  m jsonb;
begin
  select jsonb_build_object(
    'sessions_total',   count(*),
    'sessions_present', count(*) filter (where r.attendance = 'present'),
    'sessions_absent',  count(*) filter (where r.attendance = 'absent' or s.status in ('missed_student', 'missed_instructor')),
    'objectives_met',     count(*) filter (where r.objectives_met = 'met'),
    'objectives_partial', count(*) filter (where r.objectives_met = 'partial'),
    'objectives_not_met', count(*) filter (where r.objectives_met = 'not_met'),
    'participation_avg', round(avg(r.participation)::numeric, 2),
    'sessions', coalesce(jsonb_agg(jsonb_build_object(
        'position', s.position,
        'title', ps.title,
        'domain', ps.domain,
        'at', s.scheduled_at,
        'attendance', r.attendance,
        'objectives_met', r.objectives_met,
        'summary', r.summary,
        'home_recommendation', r.home_recommendation
      ) order by s.scheduled_at), '[]'::jsonb)
  ) into m
  from public.sessions s
  left join public.session_reports r on r.session_id = s.id
  left join public.program_sessions ps on ps.id = s.program_session_id
  where s.enrollment_id = p_enrollment
    and s.scheduled_at is not null
    and s.status <> 'cancelled'
    and (s.scheduled_at at time zone 'Africa/Cairo')::date between p_week and w_end;

  return m || (
    select jsonb_build_object(
      'challenges_assigned', count(*),
      'challenges_answered', count(*) filter (where a.status = 'answered'),
      'challenges_correct',  count(*) filter (where a.is_correct and not public.teen_answer_private(a.child_id, a.item_id)),
      'avg_time_ms', round(avg(a.time_ms) filter (where a.status = 'answered' and not public.teen_answer_private(a.child_id, a.item_id)))
    )
    from public.challenge_assignments a
    where a.child_id = p_child and a.assigned_for between p_week and w_end
  ) || jsonb_build_object(
    'points_earned', coalesce((
      select sum(l.points) from public.points_ledger l
       where l.child_id = p_child
         and (l.created_at at time zone 'Africa/Cairo')::date between p_week and w_end), 0),
    'badges', coalesce((
      select jsonb_agg(b.name order by cb.awarded_at)
        from public.child_badges cb join public.badges b on b.id = cb.badge_id
       where cb.child_id = p_child
         and (cb.awarded_at at time zone 'Africa/Cairo')::date between p_week and w_end), '[]'::jsonb)
  );
end;
$$;


--
-- Name: workshop_host_name(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.workshop_host_name(p_host uuid) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: workshop_seats_taken(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.workshop_seats_taken(p_session uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select count(*)::integer
    from public.workshop_bookings b
   where b.session_id = p_session
     and (b.status in ('awaiting_verification', 'confirmed')
          or (b.status = 'pending_payment' and b.hold_expires_at > now()));
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ad_stats_daily; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ad_stats_daily (
    ad_id uuid NOT NULL,
    day date NOT NULL,
    placement text NOT NULL,
    impressions bigint DEFAULT 0 NOT NULL,
    clicks bigint DEFAULT 0 NOT NULL,
    CONSTRAINT ad_stats_daily_clicks_check CHECK ((clicks >= 0)),
    CONSTRAINT ad_stats_daily_impressions_check CHECK ((impressions >= 0)),
    CONSTRAINT ad_stats_daily_placement_check CHECK ((placement ~ '^([a-z-]+:mid|other)$'::text))
);


--
-- Name: admin_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    permissions text[] DEFAULT '{}'::text[] NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    CONSTRAINT admin_roles_name_check CHECK (((char_length(btrim(name)) >= 2) AND (char_length(btrim(name)) <= 40))),
    CONSTRAINT admin_roles_permissions_allowed CHECK ((permissions <@ ARRAY['canManageUsers'::text, 'canManageInstructors'::text, 'canManageEnrollments'::text, 'canConfirmPayments'::text, 'canManageContent'::text, 'canReviewQuality'::text, 'canManageSettings'::text, 'canViewReports'::text, 'canManageIncidents'::text]))
);


--
-- Name: ads; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ads (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    advertiser_name text,
    image_url text NOT NULL,
    image_url_mobile text,
    link_url text,
    placements text[] NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    is_active boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    click_count bigint DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ads_advertiser_name_check CHECK (((advertiser_name IS NULL) OR ((char_length(btrim(advertiser_name)) >= 1) AND (char_length(btrim(advertiser_name)) <= 120)))),
    CONSTRAINT ads_check CHECK (((starts_at IS NULL) OR (ends_at IS NULL) OR (ends_at > starts_at))),
    CONSTRAINT ads_click_count_check CHECK ((click_count >= 0)),
    CONSTRAINT ads_image_url_check CHECK (((char_length(image_url) <= 400) AND (image_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/'::text))),
    CONSTRAINT ads_image_url_mobile_check CHECK (((image_url_mobile IS NULL) OR ((char_length(image_url_mobile) <= 400) AND (image_url_mobile ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/'::text)))),
    CONSTRAINT ads_link_url_check CHECK (((link_url IS NULL) OR ((char_length(link_url) <= 500) AND ((link_url ~ '^https://[^[:space:]]+$'::text) OR (link_url ~ '^/([^/[:space:]][^[:space:]]*)?$'::text))))),
    CONSTRAINT ads_placements_check CHECK ((((cardinality(placements) >= 1) AND (cardinality(placements) <= 30)) AND (array_to_string(placements, ','::text) ~ '^[a-z-]+:mid(,[a-z-]+:mid)*$'::text))),
    CONSTRAINT ads_title_check CHECK (((char_length(btrim(title)) >= 2) AND (char_length(btrim(title)) <= 120)))
);


--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id text,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT audit_logs_action_check CHECK (((char_length(action) >= 1) AND (char_length(action) <= 80))),
    CONSTRAINT audit_logs_entity_check CHECK (((char_length(entity) >= 1) AND (char_length(entity) <= 80)))
);


--
-- Name: badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    description text,
    rule jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT badges_code_check CHECK ((code ~ '^[a-z][a-z0-9_]{1,59}$'::text)),
    CONSTRAINT badges_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 80))),
    CONSTRAINT badges_rule_check1 CHECK (((rule ->> 'count'::text) ~ '^[1-9][0-9]{0,3}$'::text)),
    CONSTRAINT badges_rule_type_check CHECK (((rule ->> 'type'::text) = ANY (ARRAY['challenges_completed'::text, 'correct_streak'::text, 'domain_challenges'::text, 'weekly_goal_streak'::text, 'sessions_attended'::text, 'feedback_given'::text, 'domain_sessions_completed'::text, 'missions_done'::text, 'reviews_done'::text, 'season_activities'::text])))
);


--
-- Name: challenge_answer_keys; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challenge_answer_keys (
    item_id uuid NOT NULL,
    correct jsonb NOT NULL,
    explanation text,
    CONSTRAINT challenge_answer_keys_explanation_check CHECK (((explanation IS NULL) OR (char_length(explanation) <= 1000)))
);


--
-- Name: challenge_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challenge_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    enrollment_id uuid NOT NULL,
    item_id uuid NOT NULL,
    assigned_for date NOT NULL,
    status public.assignment_status DEFAULT 'pending'::public.assignment_status NOT NULL,
    answered_at timestamp with time zone,
    response jsonb,
    is_correct boolean,
    time_ms integer,
    points_awarded integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT challenge_assignments_check CHECK (((status <> 'answered'::public.assignment_status) OR ((answered_at IS NOT NULL) AND (response IS NOT NULL)))),
    CONSTRAINT challenge_assignments_points_awarded_check CHECK ((points_awarded >= 0)),
    CONSTRAINT challenge_assignments_time_ms_check CHECK (((time_ms IS NULL) OR ((time_ms >= 0) AND (time_ms <= 3600000))))
);


--
-- Name: challenge_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.challenge_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    domain public.content_domain NOT NULL,
    age_band public.age_band NOT NULL,
    program_session_id uuid,
    type public.challenge_type NOT NULL,
    difficulty smallint DEFAULT 1 NOT NULL,
    prompt text NOT NULL,
    options jsonb DEFAULT '[]'::jsonb NOT NULL,
    status public.challenge_status DEFAULT 'draft'::public.challenge_status NOT NULL,
    created_by uuid,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT challenge_items_check CHECK (((status = 'draft'::public.challenge_status) OR ((reviewed_by IS NOT NULL) AND (reviewed_at IS NOT NULL)))),
    CONSTRAINT challenge_items_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 3))),
    CONSTRAINT challenge_items_options_check CHECK ((jsonb_typeof(options) = 'array'::text)),
    CONSTRAINT challenge_items_prompt_check CHECK (((char_length(btrim(prompt)) >= 1) AND (char_length(btrim(prompt)) <= 1000)))
);


--
-- Name: child_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.child_badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    badge_id uuid NOT NULL,
    awarded_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: child_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.child_profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    guardian_id uuid NOT NULL,
    full_name text NOT NULL,
    birth_date date NOT NULL,
    gender text,
    avatar_url text,
    account_profile_id uuid,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT child_profiles_birth_date_check CHECK (((birth_date <= CURRENT_DATE) AND (birth_date > '1990-01-01'::date))),
    CONSTRAINT child_profiles_full_name_check CHECK (((char_length(btrim(full_name)) >= 1) AND (char_length(btrim(full_name)) <= 120))),
    CONSTRAINT child_profiles_gender_check CHECK (((gender IS NULL) OR (gender = ANY (ARRAY['male'::text, 'female'::text]))))
);


--
-- Name: coach_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrollment_id uuid NOT NULL,
    child_id uuid NOT NULL,
    instructor_id uuid,
    week_start date NOT NULL,
    body text NOT NULL,
    read_at timestamp with time zone,
    hidden_at timestamp with time zone,
    hidden_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT coach_messages_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 500))),
    CONSTRAINT coach_messages_week_start_check CHECK ((EXTRACT(dow FROM week_start) = (6)::numeric))
);


--
-- Name: coach_observations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.coach_observations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    intro_session_id uuid NOT NULL,
    child_id uuid NOT NULL,
    instructor_id uuid NOT NULL,
    version text NOT NULL,
    ratings jsonb NOT NULL,
    summary text NOT NULL,
    suggested_domain public.content_domain,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT coach_observations_ratings_check CHECK (((jsonb_typeof(ratings) = 'object'::text) AND (pg_column_size(ratings) <= 8192))),
    CONSTRAINT coach_observations_summary_check CHECK (((char_length(btrim(summary)) >= 1) AND (char_length(btrim(summary)) <= 3000))),
    CONSTRAINT coach_observations_version_check CHECK (((char_length(btrim(version)) >= 1) AND (char_length(btrim(version)) <= 40)))
);


--
-- Name: content_imports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_imports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_by uuid,
    file_name text NOT NULL,
    status text DEFAULT 'previewed'::text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    result jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    applied_at timestamp with time zone,
    CONSTRAINT content_imports_check CHECK (((status <> 'applied'::text) OR (applied_at IS NOT NULL))),
    CONSTRAINT content_imports_file_name_check CHECK (((char_length(file_name) >= 1) AND (char_length(file_name) <= 200))),
    CONSTRAINT content_imports_status_check CHECK ((status = ANY (ARRAY['previewed'::text, 'applied'::text, 'failed'::text])))
);


--
-- Name: daily_activities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.daily_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    enrollment_id uuid NOT NULL,
    assigned_for date NOT NULL,
    slot text NOT NULL,
    program_session_id uuid,
    challenge_assignment_id uuid,
    title text NOT NULL,
    body text,
    status text DEFAULT 'pending'::text NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT daily_activities_check CHECK (((slot = ANY (ARRAY['challenge'::text, 'review'::text])) = (challenge_assignment_id IS NOT NULL))),
    CONSTRAINT daily_activities_check1 CHECK (((status = 'pending'::text) OR (completed_at IS NOT NULL))),
    CONSTRAINT daily_activities_slot_check CHECK ((slot = ANY (ARRAY['challenge'::text, 'review'::text, 'mission'::text, 'preview'::text]))),
    CONSTRAINT daily_activities_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'done'::text])))
);


--
-- Name: data_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.data_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    requester_id uuid NOT NULL,
    kind text NOT NULL,
    child_id uuid,
    note text,
    status text DEFAULT 'open'::text NOT NULL,
    review_note text,
    handled_by uuid,
    handled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT data_requests_check CHECK (((kind <> 'delete_child'::text) OR (child_id IS NOT NULL))),
    CONSTRAINT data_requests_check1 CHECK (((status <> ALL (ARRAY['completed'::text, 'rejected'::text])) OR (handled_at IS NOT NULL))),
    CONSTRAINT data_requests_kind_check CHECK ((kind = ANY (ARRAY['delete_account'::text, 'delete_child'::text, 'export_data'::text]))),
    CONSTRAINT data_requests_note_check CHECK (((note IS NULL) OR (char_length(note) <= 1000))),
    CONSTRAINT data_requests_review_note_check CHECK (((review_note IS NULL) OR (char_length(review_note) <= 1000))),
    CONSTRAINT data_requests_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_review'::text, 'completed'::text, 'rejected'::text])))
);


--
-- Name: discount_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discount_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    kind text NOT NULL,
    value numeric(10,2) NOT NULL,
    max_uses integer,
    uses_count integer DEFAULT 0 NOT NULL,
    valid_from timestamp with time zone,
    valid_until timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    note text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    max_per_guardian integer DEFAULT 1,
    CONSTRAINT discount_codes_check CHECK (((kind <> 'percent'::text) OR (value <= (100)::numeric))),
    CONSTRAINT discount_codes_check1 CHECK (((valid_from IS NULL) OR (valid_until IS NULL) OR (valid_until > valid_from))),
    CONSTRAINT discount_codes_check2 CHECK (((max_uses IS NULL) OR (uses_count <= max_uses))),
    CONSTRAINT discount_codes_code_check CHECK ((code ~ '^[A-Z0-9_-]{3,32}$'::text)),
    CONSTRAINT discount_codes_kind_check CHECK ((kind = ANY (ARRAY['percent'::text, 'fixed'::text]))),
    CONSTRAINT discount_codes_max_per_guardian_check CHECK (((max_per_guardian IS NULL) OR (max_per_guardian > 0))),
    CONSTRAINT discount_codes_max_uses_check CHECK (((max_uses IS NULL) OR (max_uses > 0))),
    CONSTRAINT discount_codes_note_check CHECK (((note IS NULL) OR (char_length(note) <= 300))),
    CONSTRAINT discount_codes_uses_count_check CHECK ((uses_count >= 0)),
    CONSTRAINT discount_codes_value_check CHECK ((value > (0)::numeric))
);


--
-- Name: engagement_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.engagement_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kind text NOT NULL,
    program_session_id uuid NOT NULL,
    body text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT engagement_items_body_check CHECK (((char_length(btrim(body)) >= 3) AND (char_length(btrim(body)) <= 600))),
    CONSTRAINT engagement_items_kind_check CHECK ((kind = ANY (ARRAY['mission'::text, 'preview'::text]))),
    CONSTRAINT engagement_items_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text])))
);


--
-- Name: enrollment_installments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollment_installments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrollment_id uuid NOT NULL,
    seq integer NOT NULL,
    amount numeric(10,2) NOT NULL,
    due_on date NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    payment_method text,
    receipt_path text,
    provider text DEFAULT 'manual'::text NOT NULL,
    provider_ref text,
    paid_at timestamp with time zone,
    confirmed_by uuid,
    reminder_sent_on date,
    overdue_notified_on date,
    caused_pause boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT enrollment_installments_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT enrollment_installments_provider_check CHECK ((provider = ANY (ARRAY['manual'::text, 'xpay'::text]))),
    CONSTRAINT enrollment_installments_seq_check CHECK (((seq >= 1) AND (seq <= 6))),
    CONSTRAINT enrollment_installments_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'awaiting_verification'::text, 'paid'::text, 'cancelled'::text])))
);


--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    guardian_id uuid NOT NULL,
    child_id uuid NOT NULL,
    plan_id uuid NOT NULL,
    status public.enrollment_status DEFAULT 'pending_payment'::public.enrollment_status NOT NULL,
    amount numeric(10,2) DEFAULT 0 NOT NULL,
    discount_amount numeric(10,2) DEFAULT 0 NOT NULL,
    payment_method text,
    payment_reference text DEFAULT ('RAED-'::text || upper(substr(md5(((random())::text || (clock_timestamp())::text)), 1, 8))) NOT NULL,
    receipt_path text,
    preferred_slot jsonb,
    preferred_instructor_id uuid,
    instructor_id uuid,
    recording_consent_at timestamp with time zone,
    started_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    discount_code text,
    discount_code_id uuid,
    installment_scheme_id uuid,
    CONSTRAINT enrollments_discount_amount_check CHECK ((discount_amount >= (0)::numeric)),
    CONSTRAINT enrollments_discount_code_check CHECK (((discount_code IS NULL) OR (discount_code ~ '^[A-Z0-9_-]{3,32}$'::text))),
    CONSTRAINT enrollments_payment_method_check CHECK (((payment_method IS NULL) OR (payment_method = ANY (ARRAY['instapay'::text, 'vodafone_cash'::text]))))
);


--
-- Name: faq_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faq_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    category text NOT NULL,
    question text NOT NULL,
    answer text NOT NULL,
    points text[] DEFAULT '{}'::text[] NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    is_published boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT faq_items_answer_check CHECK (((char_length(btrim(answer)) >= 5) AND (char_length(btrim(answer)) <= 3000))),
    CONSTRAINT faq_items_category_check CHECK ((category = ANY (ARRAY['general'::text, 'sessions'::text, 'privacy'::text, 'payment'::text]))),
    CONSTRAINT faq_items_points_check CHECK ((cardinality(points) <= 10)),
    CONSTRAINT faq_items_question_check CHECK (((char_length(btrim(question)) >= 5) AND (char_length(btrim(question)) <= 300))),
    CONSTRAINT faq_items_slug_check CHECK ((slug ~ '^[a-z0-9-]{3,60}$'::text))
);


--
-- Name: guardian_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guardian_consents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    guardian_id uuid NOT NULL,
    kind text NOT NULL,
    version text NOT NULL,
    accepted_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT guardian_consents_kind_check CHECK ((kind = ANY (ARRAY['terms'::text, 'privacy'::text, 'child_protection'::text, 'guardian_authority'::text]))),
    CONSTRAINT guardian_consents_version_check CHECK (((char_length(btrim(version)) >= 1) AND (char_length(btrim(version)) <= 40)))
);


--
-- Name: guide_phrases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guide_phrases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    context text NOT NULL,
    body text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    age_band public.age_band,
    CONSTRAINT guide_phrases_body_check CHECK (((char_length(btrim(body)) >= 3) AND (char_length(btrim(body)) <= 200))),
    CONSTRAINT guide_phrases_context_check CHECK ((context = ANY (ARRAY['welcome'::text, 'done'::text, 'goal_met'::text, 'session_day'::text, 'rest'::text])))
);


--
-- Name: installment_schemes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.installment_schemes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    percents numeric(5,2)[] NOT NULL,
    interval_days integer DEFAULT 30 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT installment_schemes_interval_days_check CHECK (((interval_days >= 7) AND (interval_days <= 120))),
    CONSTRAINT installment_schemes_name_check CHECK (((char_length(btrim(name)) >= 2) AND (char_length(btrim(name)) <= 60))),
    CONSTRAINT installment_schemes_percents_check CHECK (public.installment_percents_ok(percents))
);


--
-- Name: instructor_absences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructor_absences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    instructor_id uuid NOT NULL,
    session_id uuid,
    original_scheduled_at timestamp with time zone NOT NULL,
    kind text NOT NULL,
    justified boolean NOT NULL,
    reason text NOT NULL,
    recorded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT instructor_absences_kind_check CHECK ((kind = ANY (ARRAY['notice'::text, 'late'::text, 'no_show'::text]))),
    CONSTRAINT instructor_absences_reason_check CHECK (((char_length(reason) >= 3) AND (char_length(reason) <= 500)))
);


--
-- Name: instructor_profile_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructor_profile_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    instructor_id uuid NOT NULL,
    bio text NOT NULL,
    specialties text[] NOT NULL,
    years_experience integer NOT NULL,
    avatar_url text,
    status text DEFAULT 'pending'::text NOT NULL,
    admin_feedback text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT instructor_profile_requests_admin_feedback_check CHECK (((admin_feedback IS NULL) OR ((char_length(btrim(admin_feedback)) >= 5) AND (char_length(btrim(admin_feedback)) <= 1000)))),
    CONSTRAINT instructor_profile_requests_avatar_url_check CHECK (((avatar_url IS NULL) OR (avatar_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/.+'::text))),
    CONSTRAINT instructor_profile_requests_bio_check CHECK (((char_length(btrim(bio)) >= 40) AND (char_length(btrim(bio)) <= 800))),
    CONSTRAINT instructor_profile_requests_specialties_check CHECK (((cardinality(specialties) >= 1) AND (cardinality(specialties) <= 6))),
    CONSTRAINT instructor_profile_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text]))),
    CONSTRAINT instructor_profile_requests_years_experience_check CHECK (((years_experience >= 0) AND (years_experience <= 60)))
);


--
-- Name: instructors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.instructors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    display_name text NOT NULL,
    bio text,
    specialties text[] DEFAULT '{}'::text[] NOT NULL,
    years_experience integer,
    status public.instructor_status DEFAULT 'pending_training'::public.instructor_status NOT NULL,
    weekly_schedule jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    pipeline_exempt boolean DEFAULT false NOT NULL,
    avatar_url text,
    profile_approved_at timestamp with time zone,
    CONSTRAINT instructors_avatar_url_check CHECK (((avatar_url IS NULL) OR (avatar_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/.+'::text))),
    CONSTRAINT instructors_display_name_check CHECK (((char_length(btrim(display_name)) >= 1) AND (char_length(btrim(display_name)) <= 120))),
    CONSTRAINT instructors_years_experience_check CHECK (((years_experience IS NULL) OR ((years_experience >= 0) AND (years_experience <= 60))))
);


--
-- Name: intake_assessments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.intake_assessments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    version text NOT NULL,
    ratings jsonb NOT NULL,
    goals text,
    concerns text,
    strengths text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT intake_assessments_concerns_check CHECK (((concerns IS NULL) OR (char_length(concerns) <= 1500))),
    CONSTRAINT intake_assessments_goals_check CHECK (((goals IS NULL) OR (char_length(goals) <= 1500))),
    CONSTRAINT intake_assessments_ratings_check CHECK (((jsonb_typeof(ratings) = 'object'::text) AND (pg_column_size(ratings) <= 8192))),
    CONSTRAINT intake_assessments_strengths_check CHECK (((strengths IS NULL) OR (char_length(strengths) <= 1500))),
    CONSTRAINT intake_assessments_version_check CHECK (((char_length(btrim(version)) >= 1) AND (char_length(btrim(version)) <= 40)))
);


--
-- Name: intro_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.intro_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    note text,
    status text DEFAULT 'new'::text NOT NULL,
    instructor_id uuid,
    scheduled_at timestamp with time zone,
    meeting_url text,
    handled_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT intro_sessions_check CHECK (((status <> ALL (ARRAY['scheduled'::text, 'completed'::text])) OR ((instructor_id IS NOT NULL) AND (scheduled_at IS NOT NULL)))),
    CONSTRAINT intro_sessions_meeting_url_check CHECK (((meeting_url IS NULL) OR ((meeting_url ~ '^https://'::text) AND (char_length(meeting_url) <= 500)))),
    CONSTRAINT intro_sessions_note_check CHECK (((note IS NULL) OR (char_length(note) <= 500))),
    CONSTRAINT intro_sessions_status_check CHECK ((status = ANY (ARRAY['new'::text, 'scheduled'::text, 'completed'::text, 'cancelled'::text])))
);


--
-- Name: join_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.join_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    full_name text NOT NULL,
    phone text NOT NULL,
    email text NOT NULL,
    city text NOT NULL,
    birth_date date NOT NULL,
    gender text,
    degree text NOT NULL,
    major text NOT NULL,
    university text NOT NULL,
    graduation_year integer NOT NULL,
    has_experience boolean NOT NULL,
    experience_years integer,
    experience_description text,
    experience_age_bands public.age_band[] DEFAULT '{}'::public.age_band[] NOT NULL,
    domains public.content_domain[] NOT NULL,
    preferred_age_bands public.age_band[] NOT NULL,
    tech_skills text[] DEFAULT '{}'::text[] NOT NULL,
    signature_name text NOT NULL,
    status text DEFAULT 'new'::text NOT NULL,
    review_note text,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT join_requests_check CHECK (((NOT has_experience) OR (experience_years IS NOT NULL))),
    CONSTRAINT join_requests_check1 CHECK (((status <> ALL (ARRAY['accepted'::text, 'rejected'::text])) OR (reviewed_at IS NOT NULL))),
    CONSTRAINT join_requests_city_check CHECK (((char_length(btrim(city)) >= 2) AND (char_length(btrim(city)) <= 80))),
    CONSTRAINT join_requests_degree_check CHECK ((degree = ANY (ARRAY['bachelor'::text, 'master'::text, 'doctorate'::text]))),
    CONSTRAINT join_requests_domains_check CHECK ((cardinality(domains) >= 1)),
    CONSTRAINT join_requests_email_check CHECK (((email = lower(btrim(email))) AND (char_length(email) <= 254) AND (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'::text))),
    CONSTRAINT join_requests_experience_description_check CHECK (((experience_description IS NULL) OR (char_length(experience_description) <= 1500))),
    CONSTRAINT join_requests_experience_years_check CHECK (((experience_years IS NULL) OR ((experience_years >= 0) AND (experience_years <= 60)))),
    CONSTRAINT join_requests_full_name_check CHECK (((char_length(btrim(full_name)) >= 2) AND (char_length(btrim(full_name)) <= 120))),
    CONSTRAINT join_requests_gender_check CHECK (((gender IS NULL) OR (gender = ANY (ARRAY['male'::text, 'female'::text])))),
    CONSTRAINT join_requests_graduation_year_check CHECK (((graduation_year >= 1960) AND (graduation_year <= 2100))),
    CONSTRAINT join_requests_major_check CHECK (((char_length(btrim(major)) >= 2) AND (char_length(btrim(major)) <= 120))),
    CONSTRAINT join_requests_phone_check CHECK ((phone ~ '^[0-9]{10,15}$'::text)),
    CONSTRAINT join_requests_preferred_age_bands_check CHECK ((cardinality(preferred_age_bands) >= 1)),
    CONSTRAINT join_requests_review_note_check CHECK (((review_note IS NULL) OR (char_length(review_note) <= 500))),
    CONSTRAINT join_requests_signature_name_check CHECK (((char_length(btrim(signature_name)) >= 2) AND (char_length(btrim(signature_name)) <= 120))),
    CONSTRAINT join_requests_status_check CHECK ((status = ANY (ARRAY['new'::text, 'reviewing'::text, 'accepted'::text, 'rejected'::text]))),
    CONSTRAINT join_requests_tech_skills_check CHECK ((tech_skills <@ ARRAY['video_calls'::text, 'interactive_tools'::text, 'equipment'::text])),
    CONSTRAINT join_requests_university_check CHECK (((char_length(btrim(university)) >= 2) AND (char_length(btrim(university)) <= 120)))
);


--
-- Name: link_code_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.link_code_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    guardian_id uuid NOT NULL,
    attempted_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: measurement_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.measurement_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    domain public.content_domain NOT NULL,
    age_band public.age_band NOT NULL,
    source text NOT NULL,
    form text NOT NULL,
    "position" integer NOT NULL,
    body text NOT NULL,
    reverse boolean DEFAULT false NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT measurement_items_body_check CHECK (((char_length(btrim(body)) >= 3) AND (char_length(btrim(body)) <= 300))),
    CONSTRAINT measurement_items_check CHECK (((source <> 'child'::text) OR (age_band <> '6-9'::public.age_band))),
    CONSTRAINT measurement_items_check1 CHECK (((status <> 'approved'::text) OR (approved_at IS NOT NULL))),
    CONSTRAINT measurement_items_form_check CHECK ((form = ANY (ARRAY['A'::text, 'B'::text]))),
    CONSTRAINT measurement_items_position_check CHECK (("position" >= 1)),
    CONSTRAINT measurement_items_source_check CHECK ((source = ANY (ARRAY['child'::text, 'trainer'::text, 'guardian'::text]))),
    CONSTRAINT measurement_items_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text])))
);


--
-- Name: measurement_responses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.measurement_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrollment_id uuid NOT NULL,
    point text NOT NULL,
    item_id uuid NOT NULL,
    value smallint NOT NULL,
    respondent_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT measurement_responses_point_check CHECK ((point = ANY (ARRAY['baseline'::text, 'mid'::text, 'end'::text]))),
    CONSTRAINT measurement_responses_value_check CHECK (((value >= 1) AND (value <= 4)))
);


--
-- Name: measurement_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.measurement_reviews (
    enrollment_id uuid NOT NULL,
    point text NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT measurement_reviews_point_check CHECK ((point = ANY (ARRAY['baseline'::text, 'mid'::text, 'end'::text])))
);


--
-- Name: measurement_thresholds; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.measurement_thresholds (
    domain public.content_domain NOT NULL,
    age_band public.age_band NOT NULL,
    low numeric NOT NULL,
    high numeric NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT measurement_thresholds_check CHECK (((low > (0)::numeric) AND (low < high) AND (high <= (100)::numeric)))
);


--
-- Name: member_link_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_link_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    member_id uuid NOT NULL,
    code text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    used_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT member_link_codes_code_check CHECK ((code ~ '^[A-Z2-9]{8}$'::text))
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    recipient_id uuid NOT NULL,
    title text NOT NULL,
    message text NOT NULL,
    link text,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notifications_link_check CHECK (((link IS NULL) OR (link ~ '^/'::text))),
    CONSTRAINT notifications_message_check CHECK (((char_length(btrim(message)) >= 1) AND (char_length(btrim(message)) <= 2000))),
    CONSTRAINT notifications_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)))
);


--
-- Name: offering_interests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offering_interests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    offering_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    child_id uuid,
    note text,
    status text DEFAULT 'new'::text NOT NULL,
    handled_by uuid,
    handled_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT offering_interests_note_check CHECK (((note IS NULL) OR (char_length(note) <= 500))),
    CONSTRAINT offering_interests_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'closed'::text])))
);


--
-- Name: offerings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.offerings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    domain public.content_domain,
    category text,
    age_min smallint,
    age_max smallint,
    audience text,
    goal text,
    description text,
    topics text[] DEFAULT '{}'::text[] NOT NULL,
    activities text[] DEFAULT '{}'::text[] NOT NULL,
    duration_note text,
    price_note text,
    notes text,
    source text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT offerings_age_max_check CHECK (((age_max IS NULL) OR ((age_max >= 3) AND (age_max <= 25)))),
    CONSTRAINT offerings_age_min_check CHECK (((age_min IS NULL) OR ((age_min >= 3) AND (age_min <= 25)))),
    CONSTRAINT offerings_audience_check CHECK (((audience IS NULL) OR (char_length(audience) <= 200))),
    CONSTRAINT offerings_category_check CHECK (((category IS NULL) OR (char_length(category) <= 200))),
    CONSTRAINT offerings_check CHECK (((age_min IS NULL) = (age_max IS NULL))),
    CONSTRAINT offerings_check1 CHECK (((age_min IS NULL) OR (age_min <= age_max))),
    CONSTRAINT offerings_check2 CHECK (((kind <> 'workshop'::text) OR (age_min IS NOT NULL))),
    CONSTRAINT offerings_check3 CHECK (((status = 'draft'::text) OR (goal IS NOT NULL) OR (description IS NOT NULL))),
    CONSTRAINT offerings_description_check CHECK (((description IS NULL) OR (char_length(description) <= 2000))),
    CONSTRAINT offerings_duration_note_check CHECK (((duration_note IS NULL) OR (char_length(duration_note) <= 200))),
    CONSTRAINT offerings_goal_check CHECK (((goal IS NULL) OR (char_length(goal) <= 1000))),
    CONSTRAINT offerings_kind_check CHECK ((kind = ANY (ARRAY['workshop'::text, 'consultation'::text]))),
    CONSTRAINT offerings_notes_check CHECK (((notes IS NULL) OR (char_length(notes) <= 500))),
    CONSTRAINT offerings_price_note_check CHECK (((price_note IS NULL) OR (char_length(price_note) <= 500))),
    CONSTRAINT offerings_slug_check CHECK ((slug ~ '^[a-z0-9-]{3,80}$'::text)),
    CONSTRAINT offerings_source_check CHECK (((char_length(source) >= 1) AND (char_length(source) <= 300))),
    CONSTRAINT offerings_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text]))),
    CONSTRAINT offerings_title_check CHECK (((char_length(btrim(title)) >= 2) AND (char_length(btrim(title)) <= 200)))
);


--
-- Name: payment_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id text NOT NULL,
    event_type text NOT NULL,
    installment_id uuid,
    outcome text NOT NULL,
    payload jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: points_ledger; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.points_ledger (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    points integer NOT NULL,
    source_type text NOT NULL,
    source_id text NOT NULL,
    reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT points_ledger_points_check CHECK ((points > 0)),
    CONSTRAINT points_ledger_source_type_check CHECK ((source_type = ANY (ARRAY['daily_challenge'::text, 'session_completed'::text, 'session_feedback'::text, 'badge'::text, 'manual'::text, 'mission_done'::text, 'preview_done'::text, 'weekly_goal_met'::text])))
);


--
-- Name: points_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.points_rules (
    key text NOT NULL,
    points integer NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    description text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT points_rules_key_check CHECK ((key ~ '^[a-z][a-z0-9_]{1,59}$'::text)),
    CONSTRAINT points_rules_points_check CHECK ((points >= 0))
);


--
-- Name: program_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.program_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    program_id uuid NOT NULL,
    name text NOT NULL,
    sessions_count integer NOT NULL,
    duration_months integer NOT NULL,
    price_total numeric(10,2) NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT program_plans_duration_months_check CHECK (((duration_months >= 1) AND (duration_months <= 36))),
    CONSTRAINT program_plans_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 80))),
    CONSTRAINT program_plans_price_total_check CHECK ((price_total >= (0)::numeric)),
    CONSTRAINT program_plans_sessions_count_check CHECK (((sessions_count >= 1) AND (sessions_count <= 200)))
);


--
-- Name: program_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.program_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    program_id uuid NOT NULL,
    "position" integer NOT NULL,
    domain public.content_domain NOT NULL,
    title text NOT NULL,
    main_goal text NOT NULL,
    sub_goals jsonb DEFAULT '[]'::jsonb NOT NULL,
    core_activity text,
    applied_challenge text,
    status text DEFAULT 'draft'::text NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT program_sessions_check CHECK (((status <> 'approved'::text) OR (approved_at IS NOT NULL))),
    CONSTRAINT program_sessions_position_check CHECK (("position" >= 1)),
    CONSTRAINT program_sessions_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text]))),
    CONSTRAINT program_sessions_title_check CHECK (((char_length(btrim(title)) >= 1) AND (char_length(btrim(title)) <= 200)))
);


--
-- Name: programs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.programs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    age_band public.age_band NOT NULL,
    domains public.content_domain[] NOT NULL,
    description text,
    is_active boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT programs_domains_check CHECK ((cardinality(domains) >= 1)),
    CONSTRAINT programs_name_check CHECK (((char_length(btrim(name)) >= 1) AND (char_length(btrim(name)) <= 120))),
    CONSTRAINT programs_slug_check CHECK ((slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'::text))
);


--
-- Name: purchase_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.purchase_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    requested_by uuid NOT NULL,
    kind text NOT NULL,
    plan_id uuid,
    session_id uuid,
    note text,
    status text DEFAULT 'pending'::text NOT NULL,
    decided_at timestamp with time zone,
    decision_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT purchase_requests_check CHECK ((((kind = 'plan'::text) AND (plan_id IS NOT NULL) AND (session_id IS NULL)) OR ((kind = 'workshop'::text) AND (session_id IS NOT NULL) AND (plan_id IS NULL)))),
    CONSTRAINT purchase_requests_decision_note_check CHECK (((decision_note IS NULL) OR (char_length(decision_note) <= 300))),
    CONSTRAINT purchase_requests_kind_check CHECK ((kind = ANY (ARRAY['plan'::text, 'workshop'::text]))),
    CONSTRAINT purchase_requests_note_check CHECK (((note IS NULL) OR (char_length(note) <= 300))),
    CONSTRAINT purchase_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'declined'::text, 'cancelled'::text])))
);


--
-- Name: referral_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_codes (
    guardian_id uuid NOT NULL,
    code text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT referral_codes_code_check CHECK ((code ~ '^RAED-[A-HJ-NP-Z2-9]{6}$'::text))
);


--
-- Name: seasons; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.seasons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    starts_on date NOT NULL,
    ends_on date NOT NULL,
    message text,
    is_active boolean DEFAULT true NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT seasons_check CHECK ((ends_on >= starts_on)),
    CONSTRAINT seasons_check1 CHECK (((ends_on - starts_on) <= 120)),
    CONSTRAINT seasons_message_check CHECK (((message IS NULL) OR ((char_length(btrim(message)) >= 3) AND (char_length(btrim(message)) <= 200)))),
    CONSTRAINT seasons_name_check CHECK (((char_length(btrim(name)) >= 2) AND (char_length(btrim(name)) <= 60)))
);


--
-- Name: session_change_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_change_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    requester_id uuid NOT NULL,
    requester_role text NOT NULL,
    proposed_at timestamp with time zone NOT NULL,
    reason text NOT NULL,
    status public.change_request_status DEFAULT 'pending'::public.change_request_status NOT NULL,
    admin_note text,
    decided_by uuid,
    decided_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT session_change_requests_admin_note_check CHECK (((admin_note IS NULL) OR (char_length(admin_note) <= 1000))),
    CONSTRAINT session_change_requests_reason_check CHECK (((char_length(btrim(reason)) >= 3) AND (char_length(btrim(reason)) <= 1000))),
    CONSTRAINT session_change_requests_requester_role_check CHECK ((requester_role = ANY (ARRAY['guardian'::text, 'student'::text, 'instructor'::text])))
);


--
-- Name: session_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    from_role text NOT NULL,
    understanding smallint NOT NULL,
    comfort smallint NOT NULL,
    wants_to_continue boolean NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT session_feedback_comfort_check CHECK (((comfort >= 1) AND (comfort <= 5))),
    CONSTRAINT session_feedback_comment_check CHECK (((comment IS NULL) OR (char_length(comment) <= 1000))),
    CONSTRAINT session_feedback_from_role_check CHECK ((from_role = ANY (ARRAY['guardian'::text, 'student'::text]))),
    CONSTRAINT session_feedback_understanding_check CHECK (((understanding >= 1) AND (understanding <= 5)))
);


--
-- Name: session_incidents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_incidents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    enrollment_id uuid NOT NULL,
    child_id uuid NOT NULL,
    reporter_id uuid NOT NULL,
    reporter_role text NOT NULL,
    category public.incident_category NOT NULL,
    severity public.incident_severity DEFAULT 'normal'::public.incident_severity NOT NULL,
    description text NOT NULL,
    status public.incident_status DEFAULT 'open'::public.incident_status NOT NULL,
    resolution_note text,
    resolved_by uuid,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    referral_level public.referral_level,
    referral_note text,
    triaged_by uuid,
    triaged_at timestamp with time zone,
    guardian_informed_at timestamp with time zone,
    handler_id uuid,
    CONSTRAINT session_incidents_description_check CHECK (((char_length(btrim(description)) >= 10) AND (char_length(btrim(description)) <= 4000))),
    CONSTRAINT session_incidents_referral_note_check CHECK (((referral_note IS NULL) OR (char_length(referral_note) <= 8000))),
    CONSTRAINT session_incidents_reporter_role_check CHECK ((reporter_role = ANY (ARRAY['guardian'::text, 'student'::text, 'instructor'::text]))),
    CONSTRAINT session_incidents_resolution_note_check CHECK (((resolution_note IS NULL) OR (char_length(resolution_note) <= 2000)))
);


--
-- Name: session_qa_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_qa_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    score smallint NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT session_qa_reviews_notes_check CHECK (((notes IS NULL) OR (char_length(notes) <= 4000))),
    CONSTRAINT session_qa_reviews_score_check CHECK (((score >= 1) AND (score <= 5)))
);


--
-- Name: session_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    instructor_id uuid NOT NULL,
    attendance text NOT NULL,
    objectives_met text,
    participation smallint,
    summary text,
    home_recommendation text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    adaptation_note text,
    CONSTRAINT session_reports_adaptation_note_check CHECK (((adaptation_note IS NULL) OR (char_length(adaptation_note) <= 1000))),
    CONSTRAINT session_reports_attendance_check CHECK ((attendance = ANY (ARRAY['present'::text, 'absent'::text]))),
    CONSTRAINT session_reports_check CHECK (((attendance = 'absent'::text) OR ((objectives_met IS NOT NULL) AND (participation IS NOT NULL)))),
    CONSTRAINT session_reports_home_recommendation_check CHECK (((home_recommendation IS NULL) OR (char_length(home_recommendation) <= 2000))),
    CONSTRAINT session_reports_objectives_met_check CHECK (((objectives_met IS NULL) OR (objectives_met = ANY (ARRAY['not_met'::text, 'partial'::text, 'met'::text])))),
    CONSTRAINT session_reports_participation_check CHECK (((participation IS NULL) OR ((participation >= 1) AND (participation <= 5)))),
    CONSTRAINT session_reports_summary_check CHECK (((summary IS NULL) OR (char_length(summary) <= 4000)))
);


--
-- Name: session_swap_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session_swap_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    partner_session_id uuid,
    enrollment_id uuid NOT NULL,
    instructor_id uuid NOT NULL,
    kind text NOT NULL,
    from_program_session_id uuid,
    to_program_session_id uuid,
    reason text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    decided_by uuid,
    decided_at timestamp with time zone,
    decision_note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT session_swap_requests_check CHECK ((((kind = 'replace'::text) AND (partner_session_id IS NULL)) OR (kind = 'reorder'::text))),
    CONSTRAINT session_swap_requests_decision_note_check CHECK (((decision_note IS NULL) OR (char_length(decision_note) <= 500))),
    CONSTRAINT session_swap_requests_kind_check CHECK ((kind = ANY (ARRAY['replace'::text, 'reorder'::text]))),
    CONSTRAINT session_swap_requests_reason_check CHECK (((char_length(btrim(reason)) >= 3) AND (char_length(btrim(reason)) <= 500))),
    CONSTRAINT session_swap_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])))
);


--
-- Name: sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrollment_id uuid NOT NULL,
    "position" integer NOT NULL,
    program_session_id uuid,
    instructor_id uuid,
    scheduled_at timestamp with time zone,
    status public.session_status DEFAULT 'unscheduled'::public.session_status NOT NULL,
    room_name text,
    room_url text,
    meeting_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    reminder_sent_at timestamp with time zone,
    CONSTRAINT sessions_check CHECK (((scheduled_at IS NOT NULL) OR (status = ANY (ARRAY['unscheduled'::public.session_status, 'cancelled'::public.session_status])))),
    CONSTRAINT sessions_position_check CHECK (("position" >= 1))
);


--
-- Name: signup_attributions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.signup_attributions (
    user_id uuid NOT NULL,
    source text,
    medium text,
    campaign text,
    referral_code text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT signup_attributions_campaign_check CHECK (((campaign IS NULL) OR (campaign = public.attr_clean(campaign)))),
    CONSTRAINT signup_attributions_medium_check CHECK (((medium IS NULL) OR (medium = public.attr_clean(medium)))),
    CONSTRAINT signup_attributions_source_check CHECK (((source IS NULL) OR (source = public.attr_clean(source))))
);


--
-- Name: site_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_settings (
    key text NOT NULL,
    value jsonb NOT NULL,
    is_public boolean DEFAULT false NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT site_settings_key_check CHECK ((key ~ '^[a-zA-Z][a-zA-Z0-9_.-]{0,79}$'::text))
);


--
-- Name: site_text_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_text_versions (
    id bigint NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    is_active boolean NOT NULL,
    changed_by uuid,
    changed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: site_text_versions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.site_text_versions ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.site_text_versions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: site_texts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.site_texts (
    key text NOT NULL,
    value text NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT site_texts_key_check CHECK ((key ~ '^[a-z0-9][a-z0-9.-]{1,118}$'::text)),
    CONSTRAINT site_texts_value_check CHECK (((char_length(btrim(value)) >= 1) AND (char_length(btrim(value)) <= 8000)))
);


--
-- Name: trainer_accreditations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trainer_accreditations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    instructor_id uuid NOT NULL,
    domain public.content_domain NOT NULL,
    age_band public.age_band NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    certified_at timestamp with time zone,
    certified_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT trainer_accreditations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'revoked'::text])))
);


--
-- Name: trainer_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trainer_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    enrollment_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    instructor_id uuid,
    sender text NOT NULL,
    kind text DEFAULT 'message'::text NOT NULL,
    body text NOT NULL,
    read_at timestamp with time zone,
    hidden_at timestamp with time zone,
    hidden_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT trainer_messages_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 1000))),
    CONSTRAINT trainer_messages_check CHECK (((kind = 'message'::text) OR (sender = 'guardian'::text))),
    CONSTRAINT trainer_messages_kind_check CHECK ((kind = ANY (ARRAY['message'::text, 'meeting_request'::text]))),
    CONSTRAINT trainer_messages_sender_check CHECK ((sender = ANY (ARRAY['guardian'::text, 'instructor'::text])))
);


--
-- Name: trainer_pipeline_steps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trainer_pipeline_steps (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    instructor_id uuid NOT NULL,
    step text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    score integer,
    note text,
    recorded_by uuid,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT trainer_pipeline_steps_note_check CHECK (((note IS NULL) OR (char_length(note) <= 500))),
    CONSTRAINT trainer_pipeline_steps_score_check CHECK (((score IS NULL) OR ((score >= 0) AND (score <= 100)))),
    CONSTRAINT trainer_pipeline_steps_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'passed'::text, 'failed'::text]))),
    CONSTRAINT trainer_pipeline_steps_step_check CHECK ((step = ANY (ARRAY['initial_test'::text, 'documents'::text, 'interview'::text, 'training'::text, 'final_test'::text, 'practice'::text])))
);


--
-- Name: trainer_safeguarding; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.trainer_safeguarding (
    instructor_id uuid NOT NULL,
    charter_version text,
    charter_accepted_at timestamp with time zone,
    module_completed_at timestamp with time zone,
    module_recorded_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT trainer_safeguarding_check CHECK (((charter_version IS NULL) = (charter_accepted_at IS NULL)))
);


--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_profiles (
    id uuid NOT NULL,
    full_name text NOT NULL,
    role public.user_role DEFAULT 'guardian'::public.user_role NOT NULL,
    phone text,
    avatar_url text,
    admin_role_id uuid,
    suspended_at timestamp with time zone,
    suspension_reason text,
    archived_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    birth_date date,
    CONSTRAINT user_profiles_birth_date_check CHECK (((birth_date IS NULL) OR ((birth_date <= CURRENT_DATE) AND (birth_date > '1990-01-01'::date)))),
    CONSTRAINT user_profiles_full_name_check CHECK (((char_length(btrim(full_name)) >= 1) AND (char_length(btrim(full_name)) <= 120))),
    CONSTRAINT user_profiles_phone_check CHECK (((phone IS NULL) OR ((char_length(phone) >= 6) AND (char_length(phone) <= 20))))
);


--
-- Name: weekly_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.weekly_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    child_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    enrollment_id uuid NOT NULL,
    instructor_id uuid,
    week_start date NOT NULL,
    metrics jsonb NOT NULL,
    coach_note text,
    status text DEFAULT 'draft'::text NOT NULL,
    published_at timestamp with time zone,
    published_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT weekly_reports_check CHECK (((status = 'draft'::text) OR (published_at IS NOT NULL))),
    CONSTRAINT weekly_reports_coach_note_check CHECK (((coach_note IS NULL) OR (char_length(coach_note) <= 2000))),
    CONSTRAINT weekly_reports_metrics_check CHECK (((jsonb_typeof(metrics) = 'object'::text) AND (pg_column_size(metrics) <= 32768))),
    CONSTRAINT weekly_reports_status_check CHECK ((status = ANY (ARRAY['draft'::text, 'published'::text]))),
    CONSTRAINT weekly_reports_week_start_check CHECK ((EXTRACT(dow FROM week_start) = (6)::numeric))
);


--
-- Name: workshop_bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workshop_bookings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    guardian_id uuid NOT NULL,
    child_id uuid,
    status text DEFAULT 'pending_payment'::text NOT NULL,
    amount numeric(10,2) NOT NULL,
    payment_method text,
    receipt_path text,
    hold_expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL,
    cancelled_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT workshop_bookings_amount_check CHECK ((amount >= (0)::numeric)),
    CONSTRAINT workshop_bookings_payment_method_check CHECK (((payment_method IS NULL) OR (payment_method = ANY (ARRAY['instapay'::text, 'vodafone_cash'::text])))),
    CONSTRAINT workshop_bookings_status_check CHECK ((status = ANY (ARRAY['pending_payment'::text, 'awaiting_verification'::text, 'confirmed'::text, 'cancelled'::text])))
);


--
-- Name: workshop_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.workshop_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    offering_id uuid NOT NULL,
    starts_at timestamp with time zone NOT NULL,
    duration_minutes integer DEFAULT 90 NOT NULL,
    capacity integer NOT NULL,
    price_egp numeric(10,2) DEFAULT 0 NOT NULL,
    host_name text NOT NULL,
    guest_name text,
    guest_bio text,
    status text DEFAULT 'scheduled'::text NOT NULL,
    cancelled_reason text,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    host_id uuid,
    CONSTRAINT workshop_sessions_capacity_check CHECK (((capacity >= 1) AND (capacity <= 500))),
    CONSTRAINT workshop_sessions_duration_minutes_check CHECK (((duration_minutes >= 15) AND (duration_minutes <= 480))),
    CONSTRAINT workshop_sessions_guest_bio_check CHECK (((guest_bio IS NULL) OR (char_length(guest_bio) <= 500))),
    CONSTRAINT workshop_sessions_guest_name_check CHECK (((guest_name IS NULL) OR ((char_length(btrim(guest_name)) >= 2) AND (char_length(btrim(guest_name)) <= 120)))),
    CONSTRAINT workshop_sessions_host_name_check CHECK (((char_length(btrim(host_name)) >= 2) AND (char_length(btrim(host_name)) <= 120))),
    CONSTRAINT workshop_sessions_price_egp_check CHECK ((price_egp >= (0)::numeric)),
    CONSTRAINT workshop_sessions_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'cancelled'::text])))
);


--
-- Name: FUNCTION accept_trainer_charter(p_version text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.accept_trainer_charter(p_version text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.accept_trainer_charter(p_version text) TO authenticated;
GRANT ALL ON FUNCTION public.accept_trainer_charter(p_version text) TO service_role;


--
-- Name: FUNCTION accreditations_pipeline_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.accreditations_pipeline_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.accreditations_pipeline_guard() TO service_role;


--
-- Name: FUNCTION acts_as_guardian_role(r public.user_role, bd date); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.acts_as_guardian_role(r public.user_role, bd date) TO anon;
GRANT ALL ON FUNCTION public.acts_as_guardian_role(r public.user_role, bd date) TO authenticated;
GRANT ALL ON FUNCTION public.acts_as_guardian_role(r public.user_role, bd date) TO service_role;


--
-- Name: FUNCTION admin_accept_join_request(p_request uuid, p_user uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_accept_join_request(p_request uuid, p_user uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_accept_join_request(p_request uuid, p_user uuid) TO authenticated;
GRANT ALL ON FUNCTION public.admin_accept_join_request(p_request uuid, p_user uuid) TO service_role;


--
-- Name: FUNCTION admin_add_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_add_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_add_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_add_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb) TO service_role;


--
-- Name: FUNCTION admin_add_workshop_session(p_offering uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_add_workshop_session(p_offering uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_add_workshop_session(p_offering uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_add_workshop_session(p_offering uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) TO service_role;


--
-- Name: FUNCTION admin_approve_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_approve_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_approve_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_approve_measurement_items(p_domain public.content_domain, p_age public.age_band, p_source text, p_form text) TO service_role;


--
-- Name: FUNCTION admin_assigned_challenge_ids(p_ids uuid[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_assigned_challenge_ids(p_ids uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_assigned_challenge_ids(p_ids uuid[]) TO authenticated;
GRANT ALL ON FUNCTION public.admin_assigned_challenge_ids(p_ids uuid[]) TO service_role;


--
-- Name: FUNCTION admin_cancel_workshop_booking(p_booking uuid, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_cancel_workshop_booking(p_booking uuid, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_cancel_workshop_booking(p_booking uuid, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_cancel_workshop_booking(p_booking uuid, p_reason text) TO service_role;


--
-- Name: FUNCTION admin_cancel_workshop_session(p_id uuid, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_cancel_workshop_session(p_id uuid, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_cancel_workshop_session(p_id uuid, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_cancel_workshop_session(p_id uuid, p_reason text) TO service_role;


--
-- Name: FUNCTION admin_challenge_pool_health(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_challenge_pool_health() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_challenge_pool_health() TO authenticated;
GRANT ALL ON FUNCTION public.admin_challenge_pool_health() TO service_role;


--
-- Name: FUNCTION admin_data_map_scan(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_data_map_scan() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_data_map_scan() TO authenticated;
GRANT ALL ON FUNCTION public.admin_data_map_scan() TO service_role;


--
-- Name: FUNCTION admin_decide_installment(p_installment uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_decide_installment(p_installment uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_decide_installment(p_installment uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_decide_installment(p_installment uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION admin_decide_payment(p_enrollment uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_decide_payment(p_enrollment uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_decide_payment(p_enrollment uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_decide_payment(p_enrollment uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_decide_workshop_booking(p_booking uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION admin_delete_measurement_item(p_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_delete_measurement_item(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_delete_measurement_item(p_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.admin_delete_measurement_item(p_id uuid) TO service_role;


--
-- Name: FUNCTION admin_kpis(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_kpis() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_kpis() TO authenticated;
GRANT ALL ON FUNCTION public.admin_kpis() TO service_role;


--
-- Name: FUNCTION admin_measurement_review_queue(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_measurement_review_queue() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_measurement_review_queue() TO authenticated;
GRANT ALL ON FUNCTION public.admin_measurement_review_queue() TO service_role;


--
-- Name: FUNCTION admin_record_instructor_no_show(p_session uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_record_instructor_no_show(p_session uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_record_instructor_no_show(p_session uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_record_instructor_no_show(p_session uuid, p_note text) TO service_role;


--
-- Name: FUNCTION admin_resolve_data_request(p_request uuid, p_status text, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_resolve_data_request(p_request uuid, p_status text, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_resolve_data_request(p_request uuid, p_status text, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_resolve_data_request(p_request uuid, p_status text, p_note text) TO service_role;


--
-- Name: FUNCTION admin_review_join_request(p_request uuid, p_status text, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_review_join_request(p_request uuid, p_status text, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_review_join_request(p_request uuid, p_status text, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_review_join_request(p_request uuid, p_status text, p_note text) TO service_role;


--
-- Name: FUNCTION admin_review_measurement(p_enrollment uuid, p_point text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_review_measurement(p_enrollment uuid, p_point text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_review_measurement(p_enrollment uuid, p_point text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_review_measurement(p_enrollment uuid, p_point text) TO service_role;


--
-- Name: FUNCTION admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text) TO service_role;


--
-- Name: FUNCTION admin_set_content_setting(p_key text, p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_content_setting(p_key text, p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_content_setting(p_key text, p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_content_setting(p_key text, p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_curriculum_setting(p_key text, p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_curriculum_setting(p_key text, p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_curriculum_setting(p_key text, p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_curriculum_setting(p_key text, p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_engagement_config(p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_engagement_config(p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_engagement_config(p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_engagement_config(p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_finance_setting(p_key text, p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_finance_setting(p_key text, p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_finance_setting(p_key text, p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_finance_setting(p_key text, p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_interest_status(p_interest uuid, p_status text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_interest_status(p_interest uuid, p_status text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_interest_status(p_interest uuid, p_status text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_interest_status(p_interest uuid, p_status text) TO service_role;


--
-- Name: FUNCTION admin_set_measurement_enabled(p_enabled boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_measurement_enabled(p_enabled boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_measurement_enabled(p_enabled boolean) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_measurement_enabled(p_enabled boolean) TO service_role;


--
-- Name: FUNCTION admin_set_measurement_threshold(p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_measurement_threshold(p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_measurement_threshold(p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_measurement_threshold(p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric) TO service_role;


--
-- Name: FUNCTION admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean) TO service_role;


--
-- Name: FUNCTION admin_set_points_rule(p_key text, p_points integer, p_active boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_points_rule(p_key text, p_points integer, p_active boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_points_rule(p_key text, p_points integer, p_active boolean) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_points_rule(p_key text, p_points integer, p_active boolean) TO service_role;


--
-- Name: FUNCTION admin_set_policy_setting(p_key text, p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_policy_setting(p_key text, p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_policy_setting(p_key text, p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_policy_setting(p_key text, p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_quality_setting(p_key text, p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_quality_setting(p_key text, p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_quality_setting(p_key text, p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_quality_setting(p_key text, p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_set_safeguarding_setting(p_value jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_safeguarding_setting(p_value jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_safeguarding_setting(p_value jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.admin_set_safeguarding_setting(p_value jsonb) TO service_role;


--
-- Name: FUNCTION admin_signup_sources(p_days integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_signup_sources(p_days integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_signup_sources(p_days integer) TO authenticated;
GRANT ALL ON FUNCTION public.admin_signup_sources(p_days integer) TO service_role;


--
-- Name: FUNCTION admin_unlink_member(p_member uuid, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_unlink_member(p_member uuid, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_unlink_member(p_member uuid, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_unlink_member(p_member uuid, p_reason text) TO service_role;


--
-- Name: FUNCTION admin_update_intro_session(p_request uuid, p_status text, p_instructor uuid, p_at timestamp with time zone, p_url text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_update_intro_session(p_request uuid, p_status text, p_instructor uuid, p_at timestamp with time zone, p_url text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_update_intro_session(p_request uuid, p_status text, p_instructor uuid, p_at timestamp with time zone, p_url text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_update_intro_session(p_request uuid, p_status text, p_instructor uuid, p_at timestamp with time zone, p_url text) TO service_role;


--
-- Name: FUNCTION admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean) TO authenticated;
GRANT ALL ON FUNCTION public.admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean) TO service_role;


--
-- Name: FUNCTION admin_update_workshop_session(p_id uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_update_workshop_session(p_id uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_update_workshop_session(p_id uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) TO authenticated;
GRANT ALL ON FUNCTION public.admin_update_workshop_session(p_id uuid, p_starts_at timestamp with time zone, p_duration integer, p_capacity integer, p_price numeric, p_host_id uuid, p_guest text, p_guest_bio text) TO service_role;


--
-- Name: FUNCTION admin_workshop_bookings(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_workshop_bookings() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_workshop_bookings() TO authenticated;
GRANT ALL ON FUNCTION public.admin_workshop_bookings() TO service_role;


--
-- Name: FUNCTION admin_workshop_hosts(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_workshop_hosts() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_workshop_hosts() TO authenticated;
GRANT ALL ON FUNCTION public.admin_workshop_hosts() TO service_role;


--
-- Name: FUNCTION admin_workshop_sessions(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_workshop_sessions() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_workshop_sessions() TO authenticated;
GRANT ALL ON FUNCTION public.admin_workshop_sessions() TO service_role;


--
-- Name: FUNCTION after_activity_done(p_child uuid, p_date date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.after_activity_done(p_child uuid, p_date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.after_activity_done(p_child uuid, p_date date) TO service_role;


--
-- Name: FUNCTION age_band_for(birth date, on_date date); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.age_band_for(birth date, on_date date) TO anon;
GRANT ALL ON FUNCTION public.age_band_for(birth date, on_date date) TO authenticated;
GRANT ALL ON FUNCTION public.age_band_for(birth date, on_date date) TO service_role;


--
-- Name: FUNCTION apply_instructor_absence(p_session uuid, p_kind text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.apply_instructor_absence(p_session uuid, p_kind text, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.apply_instructor_absence(p_session uuid, p_kind text, p_reason text) TO service_role;


--
-- Name: FUNCTION assign_daily_activity(p_enrollment uuid, p_date date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.assign_daily_activity(p_enrollment uuid, p_date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.assign_daily_activity(p_enrollment uuid, p_date date) TO service_role;


--
-- Name: FUNCTION assign_daily_challenge(p_enrollment uuid, p_date date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.assign_daily_challenge(p_enrollment uuid, p_date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.assign_daily_challenge(p_enrollment uuid, p_date date) TO service_role;


--
-- Name: FUNCTION cairo_today(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.cairo_today() TO anon;
GRANT ALL ON FUNCTION public.cairo_today() TO authenticated;
GRANT ALL ON FUNCTION public.cairo_today() TO service_role;


--
-- Name: FUNCTION assign_daily_challenges(p_date date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.assign_daily_challenges(p_date date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.assign_daily_challenges(p_date date) TO service_role;


--
-- Name: FUNCTION assign_instructor(p_enrollment uuid, p_instructor uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.assign_instructor(p_enrollment uuid, p_instructor uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.assign_instructor(p_enrollment uuid, p_instructor uuid) TO authenticated;
GRANT ALL ON FUNCTION public.assign_instructor(p_enrollment uuid, p_instructor uuid) TO service_role;


--
-- Name: FUNCTION attr_clean(p text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.attr_clean(p text) TO anon;
GRANT ALL ON FUNCTION public.attr_clean(p text) TO authenticated;
GRANT ALL ON FUNCTION public.attr_clean(p text) TO service_role;


--
-- Name: FUNCTION audit_column_changes(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.audit_column_changes() FROM PUBLIC;
GRANT ALL ON FUNCTION public.audit_column_changes() TO service_role;


--
-- Name: FUNCTION audit_recording_event(p_action text, p_session uuid, p_recording text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.audit_recording_event(p_action text, p_session uuid, p_recording text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.audit_recording_event(p_action text, p_session uuid, p_recording text) TO authenticated;
GRANT ALL ON FUNCTION public.audit_recording_event(p_action text, p_session uuid, p_recording text) TO service_role;


--
-- Name: FUNCTION available_installment_schemes(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.available_installment_schemes() FROM PUBLIC;
GRANT ALL ON FUNCTION public.available_installment_schemes() TO authenticated;
GRANT ALL ON FUNCTION public.available_installment_schemes() TO service_role;


--
-- Name: FUNCTION balance_program_session_order(p_program uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.balance_program_session_order(p_program uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.balance_program_session_order(p_program uuid) TO service_role;


--
-- Name: FUNCTION book_workshop(p_session uuid, p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.book_workshop(p_session uuid, p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.book_workshop(p_session uuid, p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.book_workshop(p_session uuid, p_child uuid) TO service_role;


--
-- Name: FUNCTION cairo_week_start(p_date date); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.cairo_week_start(p_date date) TO anon;
GRANT ALL ON FUNCTION public.cairo_week_start(p_date date) TO authenticated;
GRANT ALL ON FUNCTION public.cairo_week_start(p_date date) TO service_role;


--
-- Name: FUNCTION can_answer_for_child(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.can_answer_for_child(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.can_answer_for_child(p_child uuid) TO service_role;


--
-- Name: FUNCTION cancel_purchase_request(p_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_purchase_request(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_purchase_request(p_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cancel_purchase_request(p_id uuid) TO service_role;


--
-- Name: FUNCTION cancel_session_change(p_request uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_session_change(p_request uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_session_change(p_request uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cancel_session_change(p_request uuid) TO service_role;


--
-- Name: FUNCTION cancel_session_swap(p_request uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_session_swap(p_request uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_session_swap(p_request uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cancel_session_swap(p_request uuid) TO service_role;


--
-- Name: FUNCTION cancel_workshop_booking(p_booking uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_workshop_booking(p_booking uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_workshop_booking(p_booking uuid) TO authenticated;
GRANT ALL ON FUNCTION public.cancel_workshop_booking(p_booking uuid) TO service_role;


--
-- Name: FUNCTION challenge_items_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.challenge_items_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.challenge_items_guard() TO service_role;


--
-- Name: FUNCTION child_passport(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.child_passport(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.child_passport(p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.child_passport(p_child uuid) TO service_role;


--
-- Name: FUNCTION child_points(p_child uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.child_points(p_child uuid) TO anon;
GRANT ALL ON FUNCTION public.child_points(p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.child_points(p_child uuid) TO service_role;


--
-- Name: FUNCTION child_profiles_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.child_profiles_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.child_profiles_guard() TO service_role;


--
-- Name: FUNCTION child_progress(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.child_progress(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.child_progress(p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.child_progress(p_child uuid) TO service_role;


--
-- Name: FUNCTION complete_daily_activity(p_activity uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.complete_daily_activity(p_activity uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.complete_daily_activity(p_activity uuid) TO authenticated;
GRANT ALL ON FUNCTION public.complete_daily_activity(p_activity uuid) TO service_role;


--
-- Name: FUNCTION contains_contact_info(p_text text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.contains_contact_info(p_text text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.contains_contact_info(p_text text) TO authenticated;
GRANT ALL ON FUNCTION public.contains_contact_info(p_text text) TO service_role;


--
-- Name: FUNCTION create_member_link_code(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.create_member_link_code() FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_member_link_code() TO authenticated;
GRANT ALL ON FUNCTION public.create_member_link_code() TO service_role;


--
-- Name: FUNCTION current_charter_version(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.current_charter_version() FROM PUBLIC;
GRANT ALL ON FUNCTION public.current_charter_version() TO authenticated;
GRANT ALL ON FUNCTION public.current_charter_version() TO service_role;


--
-- Name: FUNCTION curriculum_adaptation_max_percent(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.curriculum_adaptation_max_percent() FROM PUBLIC;
GRANT ALL ON FUNCTION public.curriculum_adaptation_max_percent() TO authenticated;
GRANT ALL ON FUNCTION public.curriculum_adaptation_max_percent() TO service_role;


--
-- Name: FUNCTION decide_purchase_request(p_id uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.decide_purchase_request(p_id uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.decide_purchase_request(p_id uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.decide_purchase_request(p_id uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION decide_session_change(p_request uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.decide_session_change(p_request uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.decide_session_change(p_request uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.decide_session_change(p_request uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION decide_session_swap(p_request uuid, p_approve boolean, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.decide_session_swap(p_request uuid, p_approve boolean, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.decide_session_swap(p_request uuid, p_approve boolean, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.decide_session_swap(p_request uuid, p_approve boolean, p_note text) TO service_role;


--
-- Name: FUNCTION discount_codes_after_insert_audit(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.discount_codes_after_insert_audit() FROM PUBLIC;
GRANT ALL ON FUNCTION public.discount_codes_after_insert_audit() TO service_role;


--
-- Name: FUNCTION discount_codes_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.discount_codes_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.discount_codes_guard() TO service_role;


--
-- Name: FUNCTION engagement_config(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.engagement_config() FROM PUBLIC;
GRANT ALL ON FUNCTION public.engagement_config() TO authenticated;
GRANT ALL ON FUNCTION public.engagement_config() TO service_role;


--
-- Name: FUNCTION engagement_open(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.engagement_open() FROM PUBLIC;
GRANT ALL ON FUNCTION public.engagement_open() TO authenticated;
GRANT ALL ON FUNCTION public.engagement_open() TO service_role;


--
-- Name: FUNCTION enrollments_after_activate(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_after_activate() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_after_activate() TO service_role;


--
-- Name: FUNCTION enrollments_before_insert(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_before_insert() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_before_insert() TO service_role;


--
-- Name: FUNCTION enrollments_before_update(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_before_update() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_before_update() TO service_role;


--
-- Name: FUNCTION enrollments_check_instructor(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_check_instructor() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_check_instructor() TO service_role;


--
-- Name: FUNCTION enrollments_discount_limit(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_discount_limit() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_discount_limit() TO service_role;


--
-- Name: FUNCTION enrollments_make_installments(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_make_installments() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_make_installments() TO service_role;


--
-- Name: FUNCTION enrollments_recording_consent_guard(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.enrollments_recording_consent_guard() TO anon;
GRANT ALL ON FUNCTION public.enrollments_recording_consent_guard() TO authenticated;
GRANT ALL ON FUNCTION public.enrollments_recording_consent_guard() TO service_role;


--
-- Name: FUNCTION enrollments_release_discount(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_release_discount() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_release_discount() TO service_role;


--
-- Name: FUNCTION enrollments_scheme_check(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_scheme_check() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_scheme_check() TO service_role;


--
-- Name: FUNCTION enrollments_scheme_immutable(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.enrollments_scheme_immutable() TO anon;
GRANT ALL ON FUNCTION public.enrollments_scheme_immutable() TO authenticated;
GRANT ALL ON FUNCTION public.enrollments_scheme_immutable() TO service_role;


--
-- Name: FUNCTION enrollments_sync_installments(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enrollments_sync_installments() FROM PUBLIC;
GRANT ALL ON FUNCTION public.enrollments_sync_installments() TO service_role;


--
-- Name: FUNCTION evaluate_badges(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.evaluate_badges(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.evaluate_badges(p_child uuid) TO service_role;


--
-- Name: FUNCTION express_offering_interest(p_offering uuid, p_child uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.express_offering_interest(p_offering uuid, p_child uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.express_offering_interest(p_offering uuid, p_child uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.express_offering_interest(p_offering uuid, p_child uuid, p_note text) TO service_role;


--
-- Name: FUNCTION generate_enrollment_sessions(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.generate_enrollment_sessions(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.generate_enrollment_sessions(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION generate_weekly_reports(p_week date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.generate_weekly_reports(p_week date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.generate_weekly_reports(p_week date) TO service_role;


--
-- Name: FUNCTION grant_points(p_child uuid, p_rule text, p_source_type text, p_source_id text, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.grant_points(p_child uuid, p_rule text, p_source_type text, p_source_id text, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.grant_points(p_child uuid, p_rule text, p_source_type text, p_source_id text, p_reason text) TO service_role;


--
-- Name: FUNCTION guardian_blocked_from_answer(p_child uuid, p_item uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardian_blocked_from_answer(p_child uuid, p_item uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardian_blocked_from_answer(p_child uuid, p_item uuid) TO authenticated;
GRANT ALL ON FUNCTION public.guardian_blocked_from_answer(p_child uuid, p_item uuid) TO service_role;


--
-- Name: FUNCTION guardian_measurement_report(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardian_measurement_report(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardian_measurement_report(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.guardian_measurement_report(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION guardian_purchase_requests(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardian_purchase_requests() FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardian_purchase_requests() TO authenticated;
GRANT ALL ON FUNCTION public.guardian_purchase_requests() TO service_role;


--
-- Name: FUNCTION guardian_session_view(p_sessions uuid[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.guardian_session_view(p_sessions uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.guardian_session_view(p_sessions uuid[]) TO authenticated;
GRANT ALL ON FUNCTION public.guardian_session_view(p_sessions uuid[]) TO service_role;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;


--
-- Name: FUNCTION has_permission(perm text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.has_permission(perm text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_permission(perm text) TO authenticated;
GRANT ALL ON FUNCTION public.has_permission(perm text) TO service_role;


--
-- Name: FUNCTION installment_percents_ok(p numeric[]); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.installment_percents_ok(p numeric[]) TO anon;
GRANT ALL ON FUNCTION public.installment_percents_ok(p numeric[]) TO authenticated;
GRANT ALL ON FUNCTION public.installment_percents_ok(p numeric[]) TO service_role;


--
-- Name: FUNCTION installments_config(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.installments_config() FROM PUBLIC;
GRANT ALL ON FUNCTION public.installments_config() TO service_role;


--
-- Name: FUNCTION instructor_accredited_for_plan(p_instructor uuid, p_plan uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_accredited_for_plan(p_instructor uuid, p_plan uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_accredited_for_plan(p_instructor uuid, p_plan uuid) TO service_role;


--
-- Name: FUNCTION instructor_assigned_to(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_assigned_to(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_assigned_to(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.instructor_assigned_to(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION instructor_can_see_child(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_can_see_child(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_can_see_child(p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.instructor_can_see_child(p_child uuid) TO service_role;


--
-- Name: FUNCTION instructor_can_see_enrollment(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_can_see_enrollment(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_can_see_enrollment(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.instructor_can_see_enrollment(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION instructor_can_see_intake(p_child uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_can_see_intake(p_child uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_can_see_intake(p_child uuid) TO authenticated;
GRANT ALL ON FUNCTION public.instructor_can_see_intake(p_child uuid) TO service_role;


--
-- Name: FUNCTION instructor_cancel_session(p_session uuid, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructor_cancel_session(p_session uuid, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructor_cancel_session(p_session uuid, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.instructor_cancel_session(p_session uuid, p_reason text) TO service_role;


--
-- Name: FUNCTION instructors_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.instructors_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.instructors_guard() TO service_role;


--
-- Name: FUNCTION is_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin() TO authenticated;
GRANT ALL ON FUNCTION public.is_admin() TO service_role;


--
-- Name: FUNCTION is_super_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_super_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_super_admin() TO authenticated;
GRANT ALL ON FUNCTION public.is_super_admin() TO service_role;


--
-- Name: FUNCTION is_valid_weekly_schedule(p jsonb); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.is_valid_weekly_schedule(p jsonb) TO anon;
GRANT ALL ON FUNCTION public.is_valid_weekly_schedule(p jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.is_valid_weekly_schedule(p jsonb) TO service_role;


--
-- Name: FUNCTION mark_coach_message_read(p_message uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.mark_coach_message_read(p_message uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_coach_message_read(p_message uuid) TO authenticated;
GRANT ALL ON FUNCTION public.mark_coach_message_read(p_message uuid) TO service_role;


--
-- Name: FUNCTION mark_trainer_thread_read(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.mark_trainer_thread_read(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.mark_trainer_thread_read(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.mark_trainer_thread_read(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION measurement_enabled(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_enabled() FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_enabled() TO authenticated;
GRANT ALL ON FUNCTION public.measurement_enabled() TO service_role;


--
-- Name: FUNCTION measurement_form_for(p_point text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_form_for(p_point text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_form_for(p_point text) TO authenticated;
GRANT ALL ON FUNCTION public.measurement_form_for(p_point text) TO service_role;


--
-- Name: FUNCTION measurement_form_items(p_enrollment uuid, p_point text, p_source text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_form_items(p_enrollment uuid, p_point text, p_source text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_form_items(p_enrollment uuid, p_point text, p_source text) TO authenticated;
GRANT ALL ON FUNCTION public.measurement_form_items(p_enrollment uuid, p_point text, p_source text) TO service_role;


--
-- Name: FUNCTION measurement_my_source(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_my_source(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_my_source(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.measurement_my_source(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION measurement_point_open(p_enrollment uuid, p_point text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_point_open(p_enrollment uuid, p_point text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_point_open(p_enrollment uuid, p_point text) TO service_role;


--
-- Name: FUNCTION measurement_scores(p_enrollment uuid, p_point text, p_guardian boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_scores(p_enrollment uuid, p_point text, p_guardian boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_scores(p_enrollment uuid, p_point text, p_guardian boolean) TO service_role;


--
-- Name: FUNCTION measurement_status(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.measurement_status(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.measurement_status(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.measurement_status(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION my_child_ids(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_child_ids() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_child_ids() TO authenticated;
GRANT ALL ON FUNCTION public.my_child_ids() TO service_role;


--
-- Name: FUNCTION my_enrollment_ids(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_enrollment_ids() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_enrollment_ids() TO authenticated;
GRANT ALL ON FUNCTION public.my_enrollment_ids() TO service_role;


--
-- Name: FUNCTION my_instructor_id(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_instructor_id() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_instructor_id() TO authenticated;
GRANT ALL ON FUNCTION public.my_instructor_id() TO service_role;


--
-- Name: FUNCTION my_purchase_requests(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_purchase_requests() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_purchase_requests() TO authenticated;
GRANT ALL ON FUNCTION public.my_purchase_requests() TO service_role;


--
-- Name: FUNCTION my_referral_summary(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_referral_summary() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_referral_summary() TO authenticated;
GRANT ALL ON FUNCTION public.my_referral_summary() TO service_role;


--
-- Name: FUNCTION my_workshop_bookings(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.my_workshop_bookings() FROM PUBLIC;
GRANT ALL ON FUNCTION public.my_workshop_bookings() TO authenticated;
GRANT ALL ON FUNCTION public.my_workshop_bookings() TO service_role;


--
-- Name: FUNCTION notifications_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.notifications_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.notifications_guard() TO service_role;


--
-- Name: FUNCTION notify_staff(p_permission text, p_title text, p_message text, p_link text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.notify_staff(p_permission text, p_title text, p_message text, p_link text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.notify_staff(p_permission text, p_title text, p_message text, p_link text) TO service_role;


--
-- Name: FUNCTION notify_user(p_user uuid, p_title text, p_message text, p_link text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.notify_user(p_user uuid, p_title text, p_message text, p_link text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.notify_user(p_user uuid, p_title text, p_message text, p_link text) TO service_role;


--
-- Name: FUNCTION offerings_stamp(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.offerings_stamp() TO anon;
GRANT ALL ON FUNCTION public.offerings_stamp() TO authenticated;
GRANT ALL ON FUNCTION public.offerings_stamp() TO service_role;


--
-- Name: FUNCTION pending_purchase_requests_count(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pending_purchase_requests_count() FROM PUBLIC;
GRANT ALL ON FUNCTION public.pending_purchase_requests_count() TO authenticated;
GRANT ALL ON FUNCTION public.pending_purchase_requests_count() TO service_role;


--
-- Name: FUNCTION pick_challenge_item(p_child uuid, p_band public.age_band, p_domains public.content_domain[], p_cur_ps uuid, p_cur_pos integer, p_review boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pick_challenge_item(p_child uuid, p_band public.age_band, p_domains public.content_domain[], p_cur_ps uuid, p_cur_pos integer, p_review boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pick_challenge_item(p_child uuid, p_band public.age_band, p_domains public.content_domain[], p_cur_ps uuid, p_cur_pos integer, p_review boolean) TO service_role;


--
-- Name: FUNCTION points_ledger_immutable(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.points_ledger_immutable() TO anon;
GRANT ALL ON FUNCTION public.points_ledger_immutable() TO authenticated;
GRANT ALL ON FUNCTION public.points_ledger_immutable() TO service_role;


--
-- Name: FUNCTION preview_member_link(p_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.preview_member_link(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.preview_member_link(p_code text) TO authenticated;
GRANT ALL ON FUNCTION public.preview_member_link(p_code text) TO service_role;


--
-- Name: FUNCTION process_installment_reminders(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.process_installment_reminders() FROM PUBLIC;
GRANT ALL ON FUNCTION public.process_installment_reminders() TO service_role;


--
-- Name: FUNCTION program_outline(p_program uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.program_outline(p_program uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.program_outline(p_program uuid) TO anon;
GRANT ALL ON FUNCTION public.program_outline(p_program uuid) TO authenticated;
GRANT ALL ON FUNCTION public.program_outline(p_program uuid) TO service_role;


--
-- Name: FUNCTION program_plans_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.program_plans_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.program_plans_guard() TO service_role;


--
-- Name: FUNCTION promote_to_instructor(p_user uuid, p_display_name text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.promote_to_instructor(p_user uuid, p_display_name text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.promote_to_instructor(p_user uuid, p_display_name text) TO authenticated;
GRANT ALL ON FUNCTION public.promote_to_instructor(p_user uuid, p_display_name text) TO service_role;


--
-- Name: FUNCTION public_trainers(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.public_trainers() FROM PUBLIC;
GRANT ALL ON FUNCTION public.public_trainers() TO anon;
GRANT ALL ON FUNCTION public.public_trainers() TO authenticated;
GRANT ALL ON FUNCTION public.public_trainers() TO service_role;


--
-- Name: FUNCTION public_workshop_sessions(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.public_workshop_sessions() FROM PUBLIC;
GRANT ALL ON FUNCTION public.public_workshop_sessions() TO anon;
GRANT ALL ON FUNCTION public.public_workshop_sessions() TO authenticated;
GRANT ALL ON FUNCTION public.public_workshop_sessions() TO service_role;


--
-- Name: FUNCTION publish_weekly_report(p_report uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.publish_weekly_report(p_report uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.publish_weekly_report(p_report uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.publish_weekly_report(p_report uuid, p_note text) TO service_role;


--
-- Name: FUNCTION quality_supervision_overview(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.quality_supervision_overview() FROM PUBLIC;
GRANT ALL ON FUNCTION public.quality_supervision_overview() TO authenticated;
GRANT ALL ON FUNCTION public.quality_supervision_overview() TO service_role;


--
-- Name: FUNCTION record_child_protection_module(p_instructor uuid, p_done boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_child_protection_module(p_instructor uuid, p_done boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_child_protection_module(p_instructor uuid, p_done boolean) TO authenticated;
GRANT ALL ON FUNCTION public.record_child_protection_module(p_instructor uuid, p_done boolean) TO service_role;


--
-- Name: FUNCTION record_gateway_installment_payment(p_event_id text, p_event_type text, p_installment uuid, p_amount_minor bigint, p_session_id text, p_payload jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_gateway_installment_payment(p_event_id text, p_event_type text, p_installment uuid, p_amount_minor bigint, p_session_id text, p_payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_gateway_installment_payment(p_event_id text, p_event_type text, p_installment uuid, p_amount_minor bigint, p_session_id text, p_payload jsonb) TO service_role;


--
-- Name: FUNCTION record_guardian_consents(p_version text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_guardian_consents(p_version text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_guardian_consents(p_version text) TO authenticated;
GRANT ALL ON FUNCTION public.record_guardian_consents(p_version text) TO service_role;


--
-- Name: FUNCTION record_signup_attribution(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_signup_attribution() FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_signup_attribution() TO service_role;


--
-- Name: FUNCTION record_trainer_step(p_instructor uuid, p_step text, p_status text, p_score integer, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_trainer_step(p_instructor uuid, p_step text, p_status text, p_score integer, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_trainer_step(p_instructor uuid, p_step text, p_status text, p_score integer, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.record_trainer_step(p_instructor uuid, p_step text, p_status text, p_score integer, p_note text) TO service_role;


--
-- Name: FUNCTION redeem_member_link(p_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.redeem_member_link(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.redeem_member_link(p_code text) TO authenticated;
GRANT ALL ON FUNCTION public.redeem_member_link(p_code text) TO service_role;


--
-- Name: FUNCTION register_ad_click(p_ad uuid, p_placement text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_ad_click(p_ad uuid, p_placement text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_ad_click(p_ad uuid, p_placement text) TO anon;
GRANT ALL ON FUNCTION public.register_ad_click(p_ad uuid, p_placement text) TO authenticated;
GRANT ALL ON FUNCTION public.register_ad_click(p_ad uuid, p_placement text) TO service_role;


--
-- Name: FUNCTION register_ad_view(p_ad uuid, p_placement text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_ad_view(p_ad uuid, p_placement text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_ad_view(p_ad uuid, p_placement text) TO anon;
GRANT ALL ON FUNCTION public.register_ad_view(p_ad uuid, p_placement text) TO authenticated;
GRANT ALL ON FUNCTION public.register_ad_view(p_ad uuid, p_placement text) TO service_role;


--
-- Name: FUNCTION report_incident(p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.report_incident(p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.report_incident(p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text) TO authenticated;
GRANT ALL ON FUNCTION public.report_incident(p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text) TO service_role;


--
-- Name: FUNCTION request_data_action(p_kind text, p_child uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_data_action(p_kind text, p_child uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_data_action(p_kind text, p_child uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.request_data_action(p_kind text, p_child uuid, p_note text) TO service_role;


--
-- Name: FUNCTION request_intro_session(p_child uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_intro_session(p_child uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_intro_session(p_child uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.request_intro_session(p_child uuid, p_note text) TO service_role;


--
-- Name: FUNCTION request_purchase(p_kind text, p_plan uuid, p_session uuid, p_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_purchase(p_kind text, p_plan uuid, p_session uuid, p_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_purchase(p_kind text, p_plan uuid, p_session uuid, p_note text) TO authenticated;
GRANT ALL ON FUNCTION public.request_purchase(p_kind text, p_plan uuid, p_session uuid, p_note text) TO service_role;


--
-- Name: FUNCTION request_session_change(p_session uuid, p_proposed_at timestamp with time zone, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_session_change(p_session uuid, p_proposed_at timestamp with time zone, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_session_change(p_session uuid, p_proposed_at timestamp with time zone, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.request_session_change(p_session uuid, p_proposed_at timestamp with time zone, p_reason text) TO service_role;


--
-- Name: FUNCTION request_session_swap(p_session uuid, p_target uuid, p_reason text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_session_swap(p_session uuid, p_target uuid, p_reason text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_session_swap(p_session uuid, p_target uuid, p_reason text) TO authenticated;
GRANT ALL ON FUNCTION public.request_session_swap(p_session uuid, p_target uuid, p_reason text) TO service_role;


--
-- Name: FUNCTION resolve_member_link_code(p_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.resolve_member_link_code(p_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.resolve_member_link_code(p_code text) TO service_role;


--
-- Name: FUNCTION review_profile_request(p_request uuid, p_approve boolean, p_feedback text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.review_profile_request(p_request uuid, p_approve boolean, p_feedback text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.review_profile_request(p_request uuid, p_approve boolean, p_feedback text) TO authenticated;
GRANT ALL ON FUNCTION public.review_profile_request(p_request uuid, p_approve boolean, p_feedback text) TO service_role;


--
-- Name: FUNCTION safeguarding_officer(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.safeguarding_officer() FROM PUBLIC;
GRANT ALL ON FUNCTION public.safeguarding_officer() TO service_role;


--
-- Name: FUNCTION send_coach_message(p_enrollment uuid, p_body text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.send_coach_message(p_enrollment uuid, p_body text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.send_coach_message(p_enrollment uuid, p_body text) TO authenticated;
GRANT ALL ON FUNCTION public.send_coach_message(p_enrollment uuid, p_body text) TO service_role;


--
-- Name: FUNCTION send_session_reminders(p_window interval); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.send_session_reminders(p_window interval) FROM PUBLIC;
GRANT ALL ON FUNCTION public.send_session_reminders(p_window interval) TO service_role;


--
-- Name: FUNCTION send_trainer_message(p_enrollment uuid, p_body text, p_kind text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text) TO authenticated;
GRANT ALL ON FUNCTION public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text) TO service_role;


--
-- Name: FUNCTION session_adaptation_usage(p_session uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.session_adaptation_usage(p_session uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.session_adaptation_usage(p_session uuid) TO authenticated;
GRANT ALL ON FUNCTION public.session_adaptation_usage(p_session uuid) TO service_role;


--
-- Name: FUNCTION session_incidents_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.session_incidents_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.session_incidents_guard() TO service_role;


--
-- Name: FUNCTION session_party_role(p_session uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.session_party_role(p_session uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.session_party_role(p_session uuid) TO authenticated;
GRANT ALL ON FUNCTION public.session_party_role(p_session uuid) TO service_role;


--
-- Name: FUNCTION sessions_reset_reminder(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.sessions_reset_reminder() TO anon;
GRANT ALL ON FUNCTION public.sessions_reset_reminder() TO authenticated;
GRANT ALL ON FUNCTION public.sessions_reset_reminder() TO service_role;


--
-- Name: FUNCTION set_recording_consent(p_enrollment uuid, p_grant boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.set_recording_consent(p_enrollment uuid, p_grant boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_recording_consent(p_enrollment uuid, p_grant boolean) TO authenticated;
GRANT ALL ON FUNCTION public.set_recording_consent(p_enrollment uuid, p_grant boolean) TO service_role;


--
-- Name: FUNCTION site_texts_audit(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.site_texts_audit() FROM PUBLIC;
GRANT ALL ON FUNCTION public.site_texts_audit() TO service_role;


--
-- Name: FUNCTION split_installments(p_total numeric, p_percents numeric[], p_first date, p_interval integer); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.split_installments(p_total numeric, p_percents numeric[], p_first date, p_interval integer) TO anon;
GRANT ALL ON FUNCTION public.split_installments(p_total numeric, p_percents numeric[], p_first date, p_interval integer) TO authenticated;
GRANT ALL ON FUNCTION public.split_installments(p_total numeric, p_percents numeric[], p_first date, p_interval integer) TO service_role;


--
-- Name: FUNCTION start_independent_member(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.start_independent_member() FROM PUBLIC;
GRANT ALL ON FUNCTION public.start_independent_member() TO authenticated;
GRANT ALL ON FUNCTION public.start_independent_member() TO service_role;


--
-- Name: FUNCTION submit_challenge_answer(p_assignment uuid, p_response jsonb, p_time_ms integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_challenge_answer(p_assignment uuid, p_response jsonb, p_time_ms integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_challenge_answer(p_assignment uuid, p_response jsonb, p_time_ms integer) TO authenticated;
GRANT ALL ON FUNCTION public.submit_challenge_answer(p_assignment uuid, p_response jsonb, p_time_ms integer) TO service_role;


--
-- Name: FUNCTION submit_coach_observation(p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_coach_observation(p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_coach_observation(p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain) TO authenticated;
GRANT ALL ON FUNCTION public.submit_coach_observation(p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain) TO service_role;


--
-- Name: FUNCTION submit_installment_receipt(p_installment uuid, p_method text, p_path text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_installment_receipt(p_installment uuid, p_method text, p_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_installment_receipt(p_installment uuid, p_method text, p_path text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_installment_receipt(p_installment uuid, p_method text, p_path text) TO service_role;


--
-- Name: FUNCTION submit_intake_assessment(p_child uuid, p_version text, p_ratings jsonb, p_goals text, p_concerns text, p_strengths text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_intake_assessment(p_child uuid, p_version text, p_ratings jsonb, p_goals text, p_concerns text, p_strengths text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_intake_assessment(p_child uuid, p_version text, p_ratings jsonb, p_goals text, p_concerns text, p_strengths text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_intake_assessment(p_child uuid, p_version text, p_ratings jsonb, p_goals text, p_concerns text, p_strengths text) TO service_role;


--
-- Name: FUNCTION submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) TO anon;
GRANT ALL ON FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) TO authenticated;
GRANT ALL ON FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) TO service_role;


--
-- Name: FUNCTION submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb) TO authenticated;
GRANT ALL ON FUNCTION public.submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb) TO service_role;


--
-- Name: FUNCTION submit_payment_receipt(p_enrollment uuid, p_method text, p_path text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_payment_receipt(p_enrollment uuid, p_method text, p_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_payment_receipt(p_enrollment uuid, p_method text, p_path text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_payment_receipt(p_enrollment uuid, p_method text, p_path text) TO service_role;


--
-- Name: FUNCTION submit_profile_request(p_bio text, p_specialties text[], p_years integer, p_avatar_url text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_profile_request(p_bio text, p_specialties text[], p_years integer, p_avatar_url text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_profile_request(p_bio text, p_specialties text[], p_years integer, p_avatar_url text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_profile_request(p_bio text, p_specialties text[], p_years integer, p_avatar_url text) TO service_role;


--
-- Name: FUNCTION submit_session_feedback(p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_session_feedback(p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_session_feedback(p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_session_feedback(p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text) TO service_role;


--
-- Name: FUNCTION submit_session_report(p_session uuid, p_attendance text, p_objectives_met text, p_participation smallint, p_summary text, p_home_recommendation text, p_adaptation_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_session_report(p_session uuid, p_attendance text, p_objectives_met text, p_participation smallint, p_summary text, p_home_recommendation text, p_adaptation_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_session_report(p_session uuid, p_attendance text, p_objectives_met text, p_participation smallint, p_summary text, p_home_recommendation text, p_adaptation_note text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_session_report(p_session uuid, p_attendance text, p_objectives_met text, p_participation smallint, p_summary text, p_home_recommendation text, p_adaptation_note text) TO service_role;


--
-- Name: FUNCTION submit_workshop_receipt(p_booking uuid, p_method text, p_path text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_workshop_receipt(p_booking uuid, p_method text, p_path text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_workshop_receipt(p_booking uuid, p_method text, p_path text) TO authenticated;
GRANT ALL ON FUNCTION public.submit_workshop_receipt(p_booking uuid, p_method text, p_path text) TO service_role;


--
-- Name: FUNCTION suggest_instructors(p_enrollment uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.suggest_instructors(p_enrollment uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.suggest_instructors(p_enrollment uuid) TO authenticated;
GRANT ALL ON FUNCTION public.suggest_instructors(p_enrollment uuid) TO service_role;


--
-- Name: FUNCTION swap_projected_changes(p_enrollment uuid, p_a uuid, p_a_new uuid, p_b uuid, p_b_new uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.swap_projected_changes(p_enrollment uuid, p_a uuid, p_a_new uuid, p_b uuid, p_b_new uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.swap_projected_changes(p_enrollment uuid, p_a uuid, p_a_new uuid, p_b uuid, p_b_new uuid) TO service_role;


--
-- Name: FUNCTION teen_answer_private(p_child uuid, p_item uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.teen_answer_private(p_child uuid, p_item uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.teen_answer_private(p_child uuid, p_item uuid) TO service_role;


--
-- Name: FUNCTION teen_domain_private(p_child uuid, p_domain public.content_domain); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.teen_domain_private(p_child uuid, p_domain public.content_domain) FROM PUBLIC;
GRANT ALL ON FUNCTION public.teen_domain_private(p_child uuid, p_domain public.content_domain) TO service_role;


--
-- Name: FUNCTION touch_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.touch_updated_at() TO anon;
GRANT ALL ON FUNCTION public.touch_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.touch_updated_at() TO service_role;


--
-- Name: FUNCTION trainer_pipeline_complete(p_instructor uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.trainer_pipeline_complete(p_instructor uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.trainer_pipeline_complete(p_instructor uuid) TO service_role;


--
-- Name: FUNCTION triage_incident(p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.triage_incident(p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.triage_incident(p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean) TO authenticated;
GRANT ALL ON FUNCTION public.triage_incident(p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean) TO service_role;


--
-- Name: FUNCTION user_profiles_guard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.user_profiles_guard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.user_profiles_guard() TO service_role;


--
-- Name: FUNCTION weekly_report_metrics(p_child uuid, p_enrollment uuid, p_week date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.weekly_report_metrics(p_child uuid, p_enrollment uuid, p_week date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.weekly_report_metrics(p_child uuid, p_enrollment uuid, p_week date) TO service_role;


--
-- Name: FUNCTION workshop_host_name(p_host uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.workshop_host_name(p_host uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.workshop_host_name(p_host uuid) TO service_role;


--
-- Name: FUNCTION workshop_seats_taken(p_session uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.workshop_seats_taken(p_session uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.workshop_seats_taken(p_session uuid) TO service_role;


--
-- Name: TABLE ad_stats_daily; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ad_stats_daily TO anon;
GRANT ALL ON TABLE public.ad_stats_daily TO authenticated;
GRANT ALL ON TABLE public.ad_stats_daily TO service_role;


--
-- Name: TABLE admin_roles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_roles TO anon;
GRANT ALL ON TABLE public.admin_roles TO authenticated;
GRANT ALL ON TABLE public.admin_roles TO service_role;


--
-- Name: TABLE ads; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ads TO anon;
GRANT ALL ON TABLE public.ads TO authenticated;
GRANT ALL ON TABLE public.ads TO service_role;


--
-- Name: TABLE audit_logs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.audit_logs TO anon;
GRANT ALL ON TABLE public.audit_logs TO authenticated;
GRANT ALL ON TABLE public.audit_logs TO service_role;


--
-- Name: TABLE badges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.badges TO anon;
GRANT ALL ON TABLE public.badges TO authenticated;
GRANT ALL ON TABLE public.badges TO service_role;


--
-- Name: TABLE challenge_answer_keys; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.challenge_answer_keys TO anon;
GRANT ALL ON TABLE public.challenge_answer_keys TO authenticated;
GRANT ALL ON TABLE public.challenge_answer_keys TO service_role;


--
-- Name: TABLE challenge_assignments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.challenge_assignments TO anon;
GRANT ALL ON TABLE public.challenge_assignments TO authenticated;
GRANT ALL ON TABLE public.challenge_assignments TO service_role;


--
-- Name: TABLE challenge_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.challenge_items TO anon;
GRANT ALL ON TABLE public.challenge_items TO authenticated;
GRANT ALL ON TABLE public.challenge_items TO service_role;


--
-- Name: TABLE child_badges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.child_badges TO anon;
GRANT ALL ON TABLE public.child_badges TO authenticated;
GRANT ALL ON TABLE public.child_badges TO service_role;


--
-- Name: TABLE child_profiles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.child_profiles TO anon;
GRANT ALL ON TABLE public.child_profiles TO authenticated;
GRANT ALL ON TABLE public.child_profiles TO service_role;


--
-- Name: TABLE coach_messages; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.coach_messages TO anon;
GRANT ALL ON TABLE public.coach_messages TO authenticated;
GRANT ALL ON TABLE public.coach_messages TO service_role;


--
-- Name: TABLE coach_observations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.coach_observations TO anon;
GRANT ALL ON TABLE public.coach_observations TO authenticated;
GRANT ALL ON TABLE public.coach_observations TO service_role;


--
-- Name: TABLE content_imports; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_imports TO anon;
GRANT ALL ON TABLE public.content_imports TO authenticated;
GRANT ALL ON TABLE public.content_imports TO service_role;


--
-- Name: TABLE daily_activities; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.daily_activities TO anon;
GRANT ALL ON TABLE public.daily_activities TO authenticated;
GRANT ALL ON TABLE public.daily_activities TO service_role;


--
-- Name: TABLE data_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.data_requests TO anon;
GRANT ALL ON TABLE public.data_requests TO authenticated;
GRANT ALL ON TABLE public.data_requests TO service_role;


--
-- Name: TABLE discount_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.discount_codes TO anon;
GRANT ALL ON TABLE public.discount_codes TO authenticated;
GRANT ALL ON TABLE public.discount_codes TO service_role;


--
-- Name: TABLE engagement_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.engagement_items TO anon;
GRANT ALL ON TABLE public.engagement_items TO authenticated;
GRANT ALL ON TABLE public.engagement_items TO service_role;


--
-- Name: TABLE enrollment_installments; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE ON TABLE public.enrollment_installments TO authenticated;
GRANT ALL ON TABLE public.enrollment_installments TO service_role;


--
-- Name: TABLE enrollments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.enrollments TO anon;
GRANT ALL ON TABLE public.enrollments TO authenticated;
GRANT ALL ON TABLE public.enrollments TO service_role;


--
-- Name: TABLE faq_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.faq_items TO anon;
GRANT ALL ON TABLE public.faq_items TO authenticated;
GRANT ALL ON TABLE public.faq_items TO service_role;


--
-- Name: TABLE guardian_consents; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.guardian_consents TO anon;
GRANT ALL ON TABLE public.guardian_consents TO authenticated;
GRANT ALL ON TABLE public.guardian_consents TO service_role;


--
-- Name: TABLE guide_phrases; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.guide_phrases TO anon;
GRANT ALL ON TABLE public.guide_phrases TO authenticated;
GRANT ALL ON TABLE public.guide_phrases TO service_role;


--
-- Name: TABLE installment_schemes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.installment_schemes TO anon;
GRANT ALL ON TABLE public.installment_schemes TO authenticated;
GRANT ALL ON TABLE public.installment_schemes TO service_role;


--
-- Name: TABLE instructor_absences; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.instructor_absences TO anon;
GRANT ALL ON TABLE public.instructor_absences TO authenticated;
GRANT ALL ON TABLE public.instructor_absences TO service_role;


--
-- Name: TABLE instructor_profile_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.instructor_profile_requests TO anon;
GRANT ALL ON TABLE public.instructor_profile_requests TO authenticated;
GRANT ALL ON TABLE public.instructor_profile_requests TO service_role;


--
-- Name: TABLE instructors; Type: ACL; Schema: public; Owner: -
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,UPDATE ON TABLE public.instructors TO anon;
GRANT ALL ON TABLE public.instructors TO authenticated;
GRANT ALL ON TABLE public.instructors TO service_role;


--
-- Name: TABLE intake_assessments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.intake_assessments TO anon;
GRANT ALL ON TABLE public.intake_assessments TO authenticated;
GRANT ALL ON TABLE public.intake_assessments TO service_role;


--
-- Name: TABLE intro_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.intro_sessions TO anon;
GRANT ALL ON TABLE public.intro_sessions TO authenticated;
GRANT ALL ON TABLE public.intro_sessions TO service_role;


--
-- Name: TABLE join_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.join_requests TO anon;
GRANT ALL ON TABLE public.join_requests TO authenticated;
GRANT ALL ON TABLE public.join_requests TO service_role;


--
-- Name: TABLE link_code_attempts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.link_code_attempts TO anon;
GRANT ALL ON TABLE public.link_code_attempts TO authenticated;
GRANT ALL ON TABLE public.link_code_attempts TO service_role;


--
-- Name: TABLE measurement_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.measurement_items TO anon;
GRANT ALL ON TABLE public.measurement_items TO authenticated;
GRANT ALL ON TABLE public.measurement_items TO service_role;


--
-- Name: TABLE measurement_responses; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.measurement_responses TO anon;
GRANT ALL ON TABLE public.measurement_responses TO authenticated;
GRANT ALL ON TABLE public.measurement_responses TO service_role;


--
-- Name: TABLE measurement_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.measurement_reviews TO anon;
GRANT ALL ON TABLE public.measurement_reviews TO authenticated;
GRANT ALL ON TABLE public.measurement_reviews TO service_role;


--
-- Name: TABLE measurement_thresholds; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.measurement_thresholds TO anon;
GRANT ALL ON TABLE public.measurement_thresholds TO authenticated;
GRANT ALL ON TABLE public.measurement_thresholds TO service_role;


--
-- Name: TABLE member_link_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.member_link_codes TO anon;
GRANT ALL ON TABLE public.member_link_codes TO authenticated;
GRANT ALL ON TABLE public.member_link_codes TO service_role;


--
-- Name: TABLE notifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.notifications TO anon;
GRANT ALL ON TABLE public.notifications TO authenticated;
GRANT ALL ON TABLE public.notifications TO service_role;


--
-- Name: TABLE offering_interests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.offering_interests TO anon;
GRANT ALL ON TABLE public.offering_interests TO authenticated;
GRANT ALL ON TABLE public.offering_interests TO service_role;


--
-- Name: TABLE offerings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.offerings TO anon;
GRANT ALL ON TABLE public.offerings TO authenticated;
GRANT ALL ON TABLE public.offerings TO service_role;


--
-- Name: TABLE payment_events; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE ON TABLE public.payment_events TO authenticated;
GRANT ALL ON TABLE public.payment_events TO service_role;


--
-- Name: TABLE points_ledger; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.points_ledger TO anon;
GRANT ALL ON TABLE public.points_ledger TO authenticated;
GRANT ALL ON TABLE public.points_ledger TO service_role;


--
-- Name: TABLE points_rules; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.points_rules TO anon;
GRANT ALL ON TABLE public.points_rules TO authenticated;
GRANT ALL ON TABLE public.points_rules TO service_role;


--
-- Name: TABLE program_plans; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.program_plans TO anon;
GRANT ALL ON TABLE public.program_plans TO authenticated;
GRANT ALL ON TABLE public.program_plans TO service_role;


--
-- Name: TABLE program_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.program_sessions TO anon;
GRANT ALL ON TABLE public.program_sessions TO authenticated;
GRANT ALL ON TABLE public.program_sessions TO service_role;


--
-- Name: TABLE programs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.programs TO anon;
GRANT ALL ON TABLE public.programs TO authenticated;
GRANT ALL ON TABLE public.programs TO service_role;


--
-- Name: TABLE purchase_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.purchase_requests TO service_role;


--
-- Name: TABLE referral_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_codes TO anon;
GRANT ALL ON TABLE public.referral_codes TO authenticated;
GRANT ALL ON TABLE public.referral_codes TO service_role;


--
-- Name: TABLE seasons; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.seasons TO anon;
GRANT ALL ON TABLE public.seasons TO authenticated;
GRANT ALL ON TABLE public.seasons TO service_role;


--
-- Name: TABLE session_change_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_change_requests TO anon;
GRANT ALL ON TABLE public.session_change_requests TO authenticated;
GRANT ALL ON TABLE public.session_change_requests TO service_role;


--
-- Name: TABLE session_feedback; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_feedback TO anon;
GRANT ALL ON TABLE public.session_feedback TO authenticated;
GRANT ALL ON TABLE public.session_feedback TO service_role;


--
-- Name: TABLE session_incidents; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_incidents TO anon;
GRANT ALL ON TABLE public.session_incidents TO authenticated;
GRANT ALL ON TABLE public.session_incidents TO service_role;


--
-- Name: TABLE session_qa_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_qa_reviews TO anon;
GRANT ALL ON TABLE public.session_qa_reviews TO authenticated;
GRANT ALL ON TABLE public.session_qa_reviews TO service_role;


--
-- Name: TABLE session_reports; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_reports TO anon;
GRANT ALL ON TABLE public.session_reports TO authenticated;
GRANT ALL ON TABLE public.session_reports TO service_role;


--
-- Name: TABLE session_swap_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.session_swap_requests TO anon;
GRANT ALL ON TABLE public.session_swap_requests TO authenticated;
GRANT ALL ON TABLE public.session_swap_requests TO service_role;


--
-- Name: TABLE sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.sessions TO anon;
GRANT ALL ON TABLE public.sessions TO authenticated;
GRANT ALL ON TABLE public.sessions TO service_role;


--
-- Name: TABLE signup_attributions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.signup_attributions TO anon;
GRANT ALL ON TABLE public.signup_attributions TO authenticated;
GRANT ALL ON TABLE public.signup_attributions TO service_role;


--
-- Name: TABLE site_settings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.site_settings TO anon;
GRANT ALL ON TABLE public.site_settings TO authenticated;
GRANT ALL ON TABLE public.site_settings TO service_role;


--
-- Name: TABLE site_text_versions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.site_text_versions TO anon;
GRANT ALL ON TABLE public.site_text_versions TO authenticated;
GRANT ALL ON TABLE public.site_text_versions TO service_role;


--
-- Name: SEQUENCE site_text_versions_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.site_text_versions_id_seq TO anon;
GRANT ALL ON SEQUENCE public.site_text_versions_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.site_text_versions_id_seq TO service_role;


--
-- Name: TABLE site_texts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.site_texts TO anon;
GRANT ALL ON TABLE public.site_texts TO authenticated;
GRANT ALL ON TABLE public.site_texts TO service_role;


--
-- Name: TABLE trainer_accreditations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.trainer_accreditations TO anon;
GRANT ALL ON TABLE public.trainer_accreditations TO authenticated;
GRANT ALL ON TABLE public.trainer_accreditations TO service_role;


--
-- Name: TABLE trainer_messages; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.trainer_messages TO anon;
GRANT ALL ON TABLE public.trainer_messages TO authenticated;
GRANT ALL ON TABLE public.trainer_messages TO service_role;


--
-- Name: TABLE trainer_pipeline_steps; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.trainer_pipeline_steps TO anon;
GRANT ALL ON TABLE public.trainer_pipeline_steps TO authenticated;
GRANT ALL ON TABLE public.trainer_pipeline_steps TO service_role;


--
-- Name: TABLE trainer_safeguarding; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.trainer_safeguarding TO anon;
GRANT ALL ON TABLE public.trainer_safeguarding TO authenticated;
GRANT ALL ON TABLE public.trainer_safeguarding TO service_role;


--
-- Name: TABLE user_profiles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_profiles TO anon;
GRANT ALL ON TABLE public.user_profiles TO authenticated;
GRANT ALL ON TABLE public.user_profiles TO service_role;


--
-- Name: TABLE weekly_reports; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.weekly_reports TO anon;
GRANT ALL ON TABLE public.weekly_reports TO authenticated;
GRANT ALL ON TABLE public.weekly_reports TO service_role;


--
-- Name: TABLE workshop_bookings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.workshop_bookings TO anon;
GRANT ALL ON TABLE public.workshop_bookings TO authenticated;
GRANT ALL ON TABLE public.workshop_bookings TO service_role;


--
-- Name: TABLE workshop_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.workshop_sessions TO anon;
GRANT ALL ON TABLE public.workshop_sessions TO authenticated;
GRANT ALL ON TABLE public.workshop_sessions TO service_role;


--
-- PostgreSQL database dump complete
--

--
-- Data for Name: ad_stats_daily; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: admin_roles; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: ads; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: badges; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('4e5c6356-8750-4ade-9b7f-8e161fc1d345', 'weekly_goal_2', 'ثابت الخطى', 'حققت هدف الأسبوع مرتين متتاليتين', '{"type": "weekly_goal_streak", "count": 2}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('a81aadd5-352b-479a-87e8-5532e4e8b08f', 'weekly_goal_4', 'مثابر الأسابيع', 'حققت هدف الأسبوع أربع مرات متتالية', '{"type": "weekly_goal_streak", "count": 4}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('9f18db28-fe9b-498a-98b1-5b0c2704885a', 'weekly_goal_8', 'عزيمة لا تنكسر', 'حققت هدف الأسبوع ثماني مرات متتالية', '{"type": "weekly_goal_streak", "count": 8}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('8ef9b8cb-8d8e-4c6a-8560-c0bf5207711d', 'attended_3', 'بداية موفقة', 'حضرت ثلاث جلسات', '{"type": "sessions_attended", "count": 3}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('dd86f78e-0617-45ab-82d4-b06c744ac635', 'attended_10', 'حاضر دائمًا', 'حضرت عشر جلسات', '{"type": "sessions_attended", "count": 10}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('a8dc521d-dfed-4319-98ee-4d13a532c0fb', 'attended_25', 'مواظب', 'حضرت خمسًا وعشرين جلسة', '{"type": "sessions_attended", "count": 25}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('461db561-dab5-4f98-8b09-e1c92718852b', 'missions_3', 'مُطبِّق', 'أتممت ثلاث مهام تطبيق', '{"type": "missions_done", "count": 3}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('1473f4ee-05a3-43dc-9ee2-d2bb47c3cad3', 'missions_10', 'بطل العادات', 'أتممت عشر مهام تطبيق', '{"type": "missions_done", "count": 10}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('eabd8017-5224-4d63-bf90-0f23ea57b69b', 'reviews_5', 'صاحب الذاكرة', 'أتممت خمس مراجعات', '{"type": "reviews_done", "count": 5}', true, '2026-11-12 22:21:55.500899+02');
INSERT INTO public.badges (id, code, name, description, rule, is_active, created_at) VALUES ('c8625bef-6875-43b9-a26d-9238f7833053', 'feedback_5', 'صوتك يهمنا', 'قيّمت خمس جلسات', '{"type": "feedback_given", "count": 5}', true, '2026-11-12 22:21:55.500899+02');


--
-- Data for Name: challenge_answer_keys; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: challenge_assignments; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: challenge_items; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: child_badges; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: child_profiles; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: coach_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: coach_observations; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: content_imports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: daily_activities; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: data_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: discount_codes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: engagement_items; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: enrollment_installments; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: enrollments; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: faq_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('8e3845bd-957b-4e4f-8a5f-dd110edd202e', 'q-age', 'general', 'ما هي الفئات العمرية التي تستهدفها منصة رائد؟', 'صُممت منهجية رائد لتغطي الفئات العمرية من ٦ إلى ١٨ عاماً عبر مسارات متدرجة تناسب نمو الطفل والمراهق. في مرحلة الإطلاق التجريبي الحالية (MVP)، نركز على فئة الأطفال من ٦ إلى ٩ سنوات في القاهرة الكبرى، في المحورين النفسي والاجتماعي، على أن تُتاح باقي الفئات والمجالات تباعاً.', '{}', 10, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('c4158f92-16ff-4819-9a39-324ab6aa17b7', 'q-therapy', 'general', 'هل جلسات «رائد» تُعتبر علاجاً نفسياً أو استشارة طبية؟', 'كلا، التدريب في رائد هو تدريب مهاري وسلوكي وتربوي يهدف إلى تنمية شخصية الطفل وتعزيز الوعي الذاتي، إدارة المشاعر، بناء الثقة بالنفس، ومهارات التواصل الإيجابي. لا تقدم المنصة أي تشخيصات طبية ولا علاجاً للاضطرابات النفسية السريرية، وفي حال ظهور إشارات تتطلب تدخلاً متخصصاً نوجه الأسرة إلى المراجع الطبية المعتمدة.', '{}', 20, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('86c5a53f-f81a-43cc-bfd1-d5816f0faa45', 'q-session-duration', 'sessions', 'كم تبلغ مدة الجلسة الأسبوعية، وكيف تُعقد؟', 'تبلغ مدة الجلسة ٤٠ دقيقة أسبوعياً، وتُعقد بشكل فردي ومباشر (١:١) بين الطفل ومدربه التربوي المعتمد عبر غرفة فيديو خاصة على المنصة. يعتمد الأسلوب على الحوار التفاعلي الهادئ ومحاكاة المواقف الحقيقية ولعب الأدوار.', '{}', 30, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('01c569fb-d166-4b2e-85a8-8ec5f6c56723', 'q-rescheduling', 'sessions', 'ما هي سياسة إعادة جدولة أو تأجيل موعد الجلسة؟', 'تقديراً لظروف الأسرة وحرصاً على وقت والتزام المدربين، تتيح المنصة طلب تأجيل الجلسة بضوابط محددة:', '{"يجب تقديم طلب التأجيل عبر المنصة قبل موعد الجلسة بـ ٢٤ ساعة على الأقل.","يُسمح بالتأجيل بحد أقصى مرتين خلال مدة الباقة الواحدة لولي الأمر أو الطالب.","للظروف الطارئة التي تقع قبل الموعد بأقل من ٢٤ ساعة، تواصل مع فريق الدعم."}', 40, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('aa9050ec-b47f-4756-9d3d-b920f0f17a4a', 'q-privacy', 'privacy', 'كيف تضمنون أمان الطفل وخصوصية بياناته؟', 'سلامة وأمان الأطفال ركيزة أولى لا مساومة عليها في رائد، ونطبق في ذلك أعلى المعايير:', '{"غرف الفيديو خاصة بتذاكر دخول مؤقتة تصدر باسم الشخص، ولا توجد روابط عامة تتداول.","تسجيل الجلسات معطّل افتراضياً تماماً، ولا يتم إلا بموافقة صريحة وكتابية من ولي الأمر لغايات ضبط الجودة والإشراف التربوي، بمدة احتفاظ معلنة.","نكتفي بالحد الأدنى الضروري من البيانات (تاريخ الميلاد لتحديد الفئة العمرية) ولا نطلب عنوان السكن أو اسم المدرسة أو هاتف الطفل الشخصي.","لا ننشر أي صور أو أسماء لأطفال المشتركين."}', 50, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('dbafbe09-49ef-4121-b218-d566a882f267', 'q-guardian-view', 'privacy', 'ما الذي يراه ولي الأمر من تفاصيل أداء الطفل وجلساته؟', 'يتلقى ولي الأمر تقريراً أسبوعياً منتصف كل أسبوع أو بعد الجلسة، يتضمن حضور الطفل، مدى تفاعله، المهارة التي تدرب عليها، وتوصيات تطبيقية للأسرة في المنزل. في الوقت نفسه، نحترم مساحة التعبير الحر للطفل مع مدربه لبناء علاقة ثقة صحية دون انتهاك خصوصيته النفسية.', '{}', 60, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('8d9c08a1-a57a-4b0f-b8ca-b0b9a1056795', 'q-payment-methods', 'payment', 'ما هي طرق الدفع المتاحة للاشتراك في المنصة؟', 'في مرحلة الإطلاق الحالية (MVP)، نعتمد نظام التحويل اليدوي فقط عبر وسائل الدفع المعتمدة محلياً (مثل إنستاباي والمحافظ الإلكترونية كفودافون كاش في مصر). يقوم ولي الأمر بالتحويل إلى رقم الحساب المعلن في المنصة ورفع صورة الإيصال ليتم التحقق منه إدارياً وتفعيل الاشتراك. لا نطلب ولا نخزن أي بيانات لبطاقات ائتمانية على المنصة.', '{}', 70, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('48bacea6-a037-4bf3-8797-c6b6a195d8a0', 'q-plans', 'payment', 'ما هي خطط وباقات التدريب المتاحة؟', 'نوفر باقات تدريبية تتضمن مسارات متتابعة (مثل خطة ١٢ جلسة وخطة ٣٦ جلسة)، يُحدد فيها السعر النهائي بشفافية تامة من جدول الباقات المعتمد في المنصة دون أي رسوم إضافية خفية.', '{}', 80, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('7ace0a0d-270f-4d34-a9b0-786010fd5a13', 'q-daily-challenge', 'general', 'كيف يعمل التحدي اليومي ونظام النقاط والشارات؟', 'يظهر للطفل داخل المنصة تحدٍّ يومي قصير يتناسب مع موضوع جلسته الأسبوعية، مع تنبيه بالبريد لولي الأمر، مثل مواقف «ماذا تفعل لو...؟» وتطبيقات عملية في البيت. يُمنح الطفل نقاطاً وشارات تشجيعية عند إتمام التحدي بهدف غرس عادة الاستمرار والالتزام اليومي، دون أي تقييم سلبي أو مقارنة محبطة.', '{}', 90, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');
INSERT INTO public.faq_items (id, slug, category, question, answer, points, sort_order, is_published, created_at, updated_at) VALUES ('b75e75f0-520f-424c-bd83-441fe850f571', 'q-support', 'general', 'كيف يمكنني التواصل مع فريق رائد للمساعدة؟', 'فريق رائد متاح للرد على أي استفسارات أو استشارات تخص اشتراك طفلك أو الجلسات عبر البريد الرسمي المعتمد للمنصة، وتتم مراجعة الرسائل والرد عليها في أقرب وقت خلال أوقات العمل الرسمية.', '{}', 100, true, '2026-11-12 22:21:54.0297+02', '2026-11-12 22:21:54.0297+02');


--
-- Data for Name: guardian_consents; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: guide_phrases; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2c2b4404-29a8-43a3-996c-05d2812a64db', 'welcome', 'أهلًا بك في رحلتك مع رائد.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('a9b1f0b6-11d9-4893-a278-96c56c9deee4', 'welcome', 'مرحبًا من جديد، لنكمل الرحلة معًا.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2e639572-0c90-449e-8e6e-b5401b625a0f', 'done', 'أحسنت! خطوة صغيرة اليوم تصنع فرقًا كبيرًا مع الوقت.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('4e818f2a-b6fc-4197-b15a-115d4a9abf3c', 'done', 'عمل رائع، استمر بهذه الروح.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('c425e6b0-c3b5-48e8-bd6b-6812296f2e3f', 'done', 'فخورون بإنجازك اليوم.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('d5273de2-cb0e-45e5-82cc-513c6fe87243', 'goal_met', 'حققت هدف هذا الأسبوع! استمتع بإنجازك.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2388059c-dc2a-4e0a-a6ab-e41ca45a80e7', 'goal_met', 'أسبوع مميز، وأنت ماضٍ في طريقك بثبات.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('430184ca-2f11-4ff1-b621-d6fd090342d4', 'session_day', 'اليوم جلستك مع مدربك. استمتع بها واسأل عمّا يخطر ببالك.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('9a67674e-1d69-41a3-b545-baab1b440280', 'session_day', 'جلسة اليوم فرصة جديدة لتتعلم شيئًا جميلًا.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('f81e418e-b868-41c4-ab78-b029e4ee2e2e', 'rest', 'لا نشاط جديد اليوم. استرح، وتأمّل فيما تعلمته.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('09c6029b-74b0-4cfa-a962-a1ba5e81dec9', 'rest', 'يوم هادئ بلا نشاط، وغدًا نكمل الرحلة.', true, '2026-11-12 22:21:55.488125+02', NULL);
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('126b7716-5aa7-48ec-886c-576ec6f32de3', 'welcome', 'أهلًا بعودتك. اليوم فرصة لخطوة جديدة.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('5cd99a15-9de1-4245-88c6-3a6a36b41d7b', 'welcome', 'لنكمل من حيث توقفنا. أنت من يقود هذه الرحلة.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e8f04231-c8c6-4b41-82df-fa5b0c124649', 'goal_met', 'اكتمل هدف الأسبوع بجهدك وحده. أحسنت.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('7aefb2e8-76d4-41c3-a06c-b15e7c81942a', 'goal_met', 'هدف الأسبوع تحقق. هذا ما يفعله الالتزام الصغير كل يوم.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e9cd9346-bbd0-41da-956f-25c07b81d7d0', 'goal_met', 'أسبوع متميز. أثبتّ لنفسك أنك قادر على الالتزام.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('ddb19a54-055b-4d35-9691-6375f9e2f607', 'rest', 'لا نشاط جديد اليوم. وقت جميل لتقضيه مع أسرتك.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('057fffa4-11a8-4fc4-b88a-b7d013399c86', 'done', 'أحسنت. خطوة منجزة تعني التزامًا حقيقيًا.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('5caa5bdd-4b86-439c-96cc-36cbc3c3112e', 'session_day', 'اليوم يوم الجلسة! الأسئلة مرحّب بها دائمًا.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('1121c734-a394-45b5-9028-babebcd57c09', 'goal_met', 'حققت هدف الأسبوع! حان وقت الاحتفال بإنجازك.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('bbb58546-e29d-4eb2-a34f-2c0a4d79e2de', 'rest', 'اليوم هادئ. العقل يرتّب ما تعلمه أثناء الراحة.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('43df64f7-9b11-406e-855d-3f34af7b1ef6', 'goal_met', 'اكتمل هدف الأسبوع. إنجاز صنعته بجهدك.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('d4bcb0c0-4829-4c05-9764-bb41260dea47', 'goal_met', 'حققت هدف الأسبوع. انتظام يعكس نضجًا حقيقيًا.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('033a605d-1a58-4b33-8a51-78adfd7c7a20', 'session_day', 'اليوم تلتقي مدربك لتتعلم أفكارًا جديدة وتجربها معه.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('ef2b4d0f-3332-4472-ad60-e0ab77c1b573', 'session_day', 'جلسة اليوم تنتظرك. الأسئلة الصريحة مرحّب بها دائمًا.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('58434177-c3b6-4832-a7eb-65cd2b29074d', 'session_day', 'موعد الجلسة اليوم. رأيك وتجربتك جزء مهم من النقاش.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2243ee00-edce-4053-a987-bf2e05b4329a', 'done', 'عمل جيد اليوم. الاتساق أهم من الكمال.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('612971e8-029f-43e4-803f-fd99fc12f5b1', 'rest', 'يوم بلا مهام. وقت مناسب لمراجعة أهدافك بهدوء.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('bf9367b5-5df3-4d09-90c9-6500759e528d', 'rest', 'اليوم للراحة. التعلّم العميق يحتاج إلى فترات هدوء.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('d526338b-537f-4e69-be34-75a96721ee40', 'done', 'أنجزت ما عليك اليوم. هذا التزام يُحسب لك.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('4bb724f8-7e80-4aa8-8db7-d8f50bed9283', 'session_day', 'سيكون لقاؤك مع مدربك ممتعًا. هيا نتعلم معًا.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('04e40f4c-93bd-47f1-8ccd-216d51f6673c', 'done', 'رائع جدًا! كل نشاط تنجزه يجعلك أقوى.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('084d433d-3a43-4896-957d-7891ac7e03bd', 'goal_met', 'هدف الأسبوع تحقق! تستحق تصفيقًا حارًا.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e1b57063-6039-45ec-8611-57a97668da0e', 'done', 'أحسنت! أنجزت ما عليك اليوم بنجاح.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('54203473-82bd-4422-9a20-83d04be526b1', 'done', 'عمل جيد. الاستمرار على الأساسيات هو ما يصنع الفارق.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('0c79573f-7f44-491e-8a47-1e587bbffdb6', 'welcome', 'مرحبًا بك. رحلتك تسير بالسرعة التي تناسبك.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('3cf7a20b-9d42-4dbe-984f-8300c5169a5c', 'welcome', 'مرحبًا بك. الرحلة مرنة وتسير بوتيرتك.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('64ae36b3-3e26-4ea6-a737-4efd32f2025a', 'session_day', 'اليوم لقاؤك مع مدربك. فرصة لتتعمق في موضوع يهمك.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('5695418b-7b3a-42bb-b675-eb66729386de', 'rest', 'لا نشاط اليوم. الراحة جزء من الأداء الجيد.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('b180162a-d97c-49b3-8cc1-a2a937b0df0d', 'done', 'إنجاز جميل اليوم. خطوة بعد خطوة تبني عادات قوية.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('11c4d60d-bf77-43e8-8dd5-f50487eedf2e', 'session_day', 'جلستك مع مدربك اليوم. الأسئلة الجيدة نصف التعلّم.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2b9aa3e7-39a5-432b-810e-1d3b6d12927a', 'session_day', 'جلسة اليوم مع مدربك. مساحة للحوار وتبادل الخبرات.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('af9a2a08-d6da-440c-b7b6-8cd4c78dd1c6', 'done', 'ما أجمل ما فعلت! خطوة جديدة في رحلتك.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e1ec941b-c09f-468f-b3b6-6b410a2c650b', 'goal_met', 'تحقق هدف هذا الأسبوع، وهو دليل على قدرتك على الوفاء بالتزاماتك.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('7975b957-7800-4957-9c9c-9869c58e8091', 'done', 'عمل رائع! تعلمت اليوم شيئًا يبقى معك.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('512460fd-1046-458b-9b88-55dc02fd49ed', 'session_day', 'جلسة اليوم تنتظرك. الحوار الصريح هو أفضل طريق للفهم.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('9bd312be-8926-4f8f-bd81-bc4bdef2fb36', 'welcome', 'أهلًا بك في رحلتك. خطوة صغيرة اليوم تكفي.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('51bd8930-b211-4116-a783-d0332c623f89', 'welcome', 'مرحبًا بك! لنرَ ما يخبّئه لك اليوم.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('4f218cc0-417f-4fe8-b3a3-297518304b3d', 'done', 'برافو! أنت تتعلم شيئًا جديدًا كل يوم.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('cfbfb710-f81e-419f-9760-3962adc56ffa', 'done', 'أنت تتقدم بثبات. فخورون بك.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('5bd8b516-3472-4899-b748-2038a15a3396', 'welcome', 'نحن سعداء برؤيتك اليوم. هيا بنا!', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('fb123414-611c-4a16-b65a-88481c96509a', 'rest', 'استراحة اليوم، ونعود غدًا بتركيز أكبر.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('53ac037c-db7f-4d8c-b260-b4a3eed61d2c', 'session_day', 'موعد الجلسة اليوم. تجربتك ورأيك يُثريان النقاش.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2caa261c-4706-4b4f-9c0c-1828855f931d', 'welcome', 'نقدّر وجودك. ما تبنيه الآن يخدمك في المراحل القادمة.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('3963a3a6-1389-4943-9dd0-a80205ed5772', 'rest', 'لا نشاط اليوم. وقتك لك، والراحة جزء من التقدم.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('40e357b9-5088-4d6a-a7ed-2e86e6eb82ca', 'goal_met', 'أنجزت كل ما خططنا له هذا الأسبوع. ما أروعك!', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('446cd011-b3ba-400e-89e4-dbbd9ba0d72a', 'welcome', 'يسعدنا وجودك. كل خطوة تقرّبك من أفضل نسخة منك.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('a16675e9-b3a1-40a4-be8f-69f7b093c2b2', 'welcome', 'نسعد بوجودك. ما تبنيه اليوم يصنع فرقًا لاحقًا.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('7b5bb7d3-85ee-4069-bb0a-8f3ad0d3b748', 'session_day', 'جلستك اليوم. هي مساحتك للنقاش وطرح الأسئلة بحرية.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('495665cc-6cde-48c6-ad47-555676c560d4', 'goal_met', 'هدف هذا الأسبوع تحقق، وهذا يدل على إصرار حقيقي.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('0e1fba9e-ea45-4c16-a654-9c1336fdc121', 'done', 'جهد يُحسب لك. نقدّر التزامك.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('9a221563-a14d-4741-88e0-883cdce90502', 'done', 'تم إنجاز نشاط اليوم. الانتظام صفة القادة.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e7b63e44-bc04-4406-8523-3ff26e7baebc', 'session_day', 'جلسة اليوم فرصة لتسأل وتناقش وتتعلم من تجارب الآخرين.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('1ad94aca-e3fa-4723-a746-bb262a9fb492', 'welcome', 'يومك سعيد! عندنا شيء جميل ننتظر أن نتعلمه.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('6d0747fa-933d-4b18-9d36-b53f17640cab', 'rest', 'استراحة اليوم، ونعود غدًا بحماس جديد.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('93b36295-f621-447c-9d35-91114a9b06fa', 'welcome', 'أهلًا بعودتك. اليوم فرصة لخطوة مدروسة.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('95de27ff-6bbf-4b49-aea5-f2dde17e9b67', 'rest', 'لا نشاط اليوم. الراحة جزء من التعلّم أيضًا.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('ce3bb4ea-0ee0-4fbd-a904-133acb4aa3c5', 'rest', 'حتى المستكشفون يحتاجون إلى راحة. نراك قريبًا!', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('665aadd5-bb30-473d-837a-f87b1663e336', 'goal_met', 'حققت هدف هذا الأسبوع! التزامك يستحق التقدير.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('9ac8cefb-6eef-4be8-9703-439247581f65', 'rest', 'اليوم للراحة. ما تعلمته يحتاج وقتًا ليستقر.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('a4c4d1a7-5179-4b0b-a443-58b8f9dd1d1d', 'rest', 'يوم هادئ اليوم. وقت مناسب لتتذكر أجمل ما تعلمته هذا الأسبوع.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('2a792c7a-714a-4142-a606-e0455da68bd4', 'done', 'أنجزت نشاط اليوم. هذه العادات الصغيرة تصنع شخصية قوية.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('abf71e87-9a7d-4f06-a06a-602a33319309', 'session_day', 'موعد الجلسة اليوم، والفضول هو كل ما تحتاجه.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('1e1c8f88-09f3-481d-ad8d-d3238c28af50', 'welcome', 'لنواصل من حيث توقفنا. القرار والاتجاه لك.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('6ea64bf1-79ae-4268-ac11-f04355f5b7ac', 'welcome', 'هيا نكمل الرحلة. ما تتعلمه اليوم يفيدك غدًا.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('ee7d4775-b4ba-4c5e-9033-ee39f61f1933', 'goal_met', 'نجمة الأسبوع هي أنت! أحسنت.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('6f345dc6-3b7c-478e-af0e-6b18c7f879e4', 'rest', 'يوم راحة. وقت مناسب لتطبيق ما تعلمته مع أسرتك وأصدقائك.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('0a535b8a-55e6-415b-9b33-d763597ce9c3', 'session_day', 'جلسة اليوم مليئة بالأفكار الجديدة. نتمنى لك وقتًا ممتعًا.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('27fc5f42-720f-4f68-afa8-ead2dd02ade4', 'goal_met', 'أكملت هدف الأسبوع بجدارة، وهكذا تُبنى العادات الجميلة.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('33d2d7cd-1091-4069-9ef0-69d290db780e', 'rest', 'استراحة اليوم، ونتابع في الغد.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('3a537c65-0ec9-4a91-b424-46992596cbf1', 'goal_met', 'حققت هدف الأسبوع. التزام يستحق الفخر.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('8a023bff-950c-41d3-a7b1-57eccc0e7fad', 'done', 'خطوة محسوبة اليوم. نقدّر انتظامك.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('0f029452-af87-40f8-b4e8-40cd7e8f2292', 'done', 'أحسنت! الاستمرار هو سر النجاح.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('a81dd72f-88d3-4e24-8c94-07079b0ea6f4', 'rest', 'يوم بلا مهام. فرصة لتفكر فيما تعلمته بهدوء.', true, '2026-11-12 22:21:55.717144+02', '13-15');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('fdae945c-3d8e-4860-9755-1cf7398a60cb', 'session_day', 'اليوم لقاؤك مع مدربك. فرصة لمناقشة ما يهمك بصراحة.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('ce673583-31f7-40e1-98eb-2bc6ad3d904e', 'rest', 'اليوم يوم راحة. وقت للعب والاسترخاء، ونلتقي غدًا.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('78ffc3b3-3c36-4518-86e3-4a3fa486a966', 'welcome', 'أهلًا بك من جديد. رحلتك مستمرة، ولكل يوم فرصة.', true, '2026-11-12 22:21:55.717144+02', '10-12');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('e6ca2b3c-3bf6-413b-bc00-dfd206a23f9f', 'session_day', 'اليوم موعدك مع مدربك. ما أجمل أن تحمل أسئلتك معك!', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('73976aff-9be1-4ac3-aa52-c2ff6156d748', 'welcome', 'مرحبًا بك! هيا نبدأ مغامرة اليوم.', true, '2026-11-12 22:21:55.717144+02', '6-9');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('bf7c86ec-c1aa-48d3-b910-cebebc6c16c8', 'goal_met', 'أسبوع مكتمل الأهداف. هذا ما يميز الملتزمين.', true, '2026-11-12 22:21:55.717144+02', '16-18');
INSERT INTO public.guide_phrases (id, context, body, is_active, created_at, age_band) VALUES ('4a836a5c-26fc-4b32-8b22-85c2e4e3e125', 'goal_met', 'أسبوع ناجح! أنجزت ما وعدت به نفسك.', true, '2026-11-12 22:21:55.717144+02', '10-12');


--
-- Data for Name: installment_schemes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: instructor_absences; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: instructor_profile_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: instructors; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: intake_assessments; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: intro_sessions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: join_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: link_code_attempts; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: measurement_items; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: measurement_responses; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: measurement_reviews; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: measurement_thresholds; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: member_link_codes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: offering_interests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: offerings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: payment_events; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: points_ledger; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: points_rules; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('daily_challenge', 10, true, 'إتمام التحدي اليومي', '2026-11-12 22:21:53.222949+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('session_completed', 20, true, 'إكمال الجلسة الأسبوعية', '2026-11-12 22:21:53.222949+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('session_feedback', 5, true, 'إكمال تقييم الجلسة', '2026-11-12 22:21:53.222949+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('mission_done', 15, true, 'إتمام مهمة التطبيق', '2026-11-12 22:21:55.466189+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('review_done', 8, true, 'إتمام مراجعة', '2026-11-12 22:21:55.466189+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('preview_done', 5, true, 'إتمام التمهيد للجلسة القادمة', '2026-11-12 22:21:55.466189+02');
INSERT INTO public.points_rules (key, points, is_active, description, updated_at) VALUES ('weekly_goal_met', 20, true, 'تحقيق الهدف الأسبوعي', '2026-11-12 22:21:55.466189+02');


--
-- Data for Name: program_plans; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: program_sessions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: programs; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: purchase_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: referral_codes; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: seasons; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_change_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_feedback; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_incidents; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_qa_reviews; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: session_swap_requests; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: sessions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: signup_attributions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: site_settings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.site_settings (key, value, is_public, updated_by, updated_at) VALUES ('contact.whatsapp', '"201111606577"', true, NULL, '2026-11-12 22:21:53.740549+02');
INSERT INTO public.site_settings (key, value, is_public, updated_by, updated_at) VALUES ('privacy.teen', '{"domains": ["psychological", "social", "religious"], "enabled": true, "fromAge": 13}', true, NULL, '2026-11-12 22:21:54.774038+02');
INSERT INTO public.site_settings (key, value, is_public, updated_by, updated_at) VALUES ('safeguarding', '{"officerId": null, "escalationHours": 4, "notifyGuardianOnRed": false}', false, NULL, '2026-11-12 22:21:54.831024+02');


--
-- Data for Name: site_text_versions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: site_texts; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: trainer_accreditations; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: trainer_messages; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: trainer_pipeline_steps; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: trainer_safeguarding; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: user_profiles; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: weekly_reports; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: workshop_bookings; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: workshop_sessions; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Name: site_text_versions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.site_text_versions_id_seq', 1, false);


--
-- PostgreSQL database dump complete
--

--
-- Name: ad_stats_daily ad_stats_daily_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ad_stats_daily
    ADD CONSTRAINT ad_stats_daily_pkey PRIMARY KEY (ad_id, day, placement);


--
-- Name: admin_roles admin_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_roles
    ADD CONSTRAINT admin_roles_pkey PRIMARY KEY (id);


--
-- Name: ads ads_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ads
    ADD CONSTRAINT ads_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: badges badges_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_code_key UNIQUE (code);


--
-- Name: badges badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_pkey PRIMARY KEY (id);


--
-- Name: challenge_answer_keys challenge_answer_keys_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_answer_keys
    ADD CONSTRAINT challenge_answer_keys_pkey PRIMARY KEY (item_id);


--
-- Name: challenge_assignments challenge_assignments_child_id_assigned_for_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_assignments
    ADD CONSTRAINT challenge_assignments_child_id_assigned_for_key UNIQUE (child_id, assigned_for);


--
-- Name: challenge_assignments challenge_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_assignments
    ADD CONSTRAINT challenge_assignments_pkey PRIMARY KEY (id);


--
-- Name: challenge_items challenge_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_items
    ADD CONSTRAINT challenge_items_pkey PRIMARY KEY (id);


--
-- Name: child_badges child_badges_child_id_badge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_badges
    ADD CONSTRAINT child_badges_child_id_badge_id_key UNIQUE (child_id, badge_id);


--
-- Name: child_badges child_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_badges
    ADD CONSTRAINT child_badges_pkey PRIMARY KEY (id);


--
-- Name: child_profiles child_profiles_account_profile_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_profiles
    ADD CONSTRAINT child_profiles_account_profile_id_key UNIQUE (account_profile_id);


--
-- Name: child_profiles child_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_profiles
    ADD CONSTRAINT child_profiles_pkey PRIMARY KEY (id);


--
-- Name: coach_messages coach_messages_enrollment_id_week_start_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_enrollment_id_week_start_key UNIQUE (enrollment_id, week_start);


--
-- Name: coach_messages coach_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_pkey PRIMARY KEY (id);


--
-- Name: coach_observations coach_observations_intro_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_observations
    ADD CONSTRAINT coach_observations_intro_session_id_key UNIQUE (intro_session_id);


--
-- Name: coach_observations coach_observations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_observations
    ADD CONSTRAINT coach_observations_pkey PRIMARY KEY (id);


--
-- Name: content_imports content_imports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_imports
    ADD CONSTRAINT content_imports_pkey PRIMARY KEY (id);


--
-- Name: daily_activities daily_activities_child_id_assigned_for_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_child_id_assigned_for_key UNIQUE (child_id, assigned_for);


--
-- Name: daily_activities daily_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_pkey PRIMARY KEY (id);


--
-- Name: data_requests data_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_requests
    ADD CONSTRAINT data_requests_pkey PRIMARY KEY (id);


--
-- Name: discount_codes discount_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount_codes
    ADD CONSTRAINT discount_codes_code_key UNIQUE (code);


--
-- Name: discount_codes discount_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount_codes
    ADD CONSTRAINT discount_codes_pkey PRIMARY KEY (id);


--
-- Name: engagement_items engagement_items_kind_program_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.engagement_items
    ADD CONSTRAINT engagement_items_kind_program_session_id_key UNIQUE (kind, program_session_id);


--
-- Name: engagement_items engagement_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.engagement_items
    ADD CONSTRAINT engagement_items_pkey PRIMARY KEY (id);


--
-- Name: enrollment_installments enrollment_installments_enrollment_id_seq_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_installments
    ADD CONSTRAINT enrollment_installments_enrollment_id_seq_key UNIQUE (enrollment_id, seq);


--
-- Name: enrollment_installments enrollment_installments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_installments
    ADD CONSTRAINT enrollment_installments_pkey PRIMARY KEY (id);


--
-- Name: enrollment_installments enrollment_installments_provider_ref_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_installments
    ADD CONSTRAINT enrollment_installments_provider_ref_key UNIQUE (provider_ref);


--
-- Name: enrollments enrollments_payment_reference_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_payment_reference_key UNIQUE (payment_reference);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: faq_items faq_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faq_items
    ADD CONSTRAINT faq_items_pkey PRIMARY KEY (id);


--
-- Name: faq_items faq_items_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faq_items
    ADD CONSTRAINT faq_items_slug_key UNIQUE (slug);


--
-- Name: guardian_consents guardian_consents_guardian_id_kind_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guardian_consents
    ADD CONSTRAINT guardian_consents_guardian_id_kind_version_key UNIQUE (guardian_id, kind, version);


--
-- Name: guardian_consents guardian_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guardian_consents
    ADD CONSTRAINT guardian_consents_pkey PRIMARY KEY (id);


--
-- Name: guide_phrases guide_phrases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guide_phrases
    ADD CONSTRAINT guide_phrases_pkey PRIMARY KEY (id);


--
-- Name: installment_schemes installment_schemes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.installment_schemes
    ADD CONSTRAINT installment_schemes_pkey PRIMARY KEY (id);


--
-- Name: instructor_absences instructor_absences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_absences
    ADD CONSTRAINT instructor_absences_pkey PRIMARY KEY (id);


--
-- Name: instructor_profile_requests instructor_profile_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_profile_requests
    ADD CONSTRAINT instructor_profile_requests_pkey PRIMARY KEY (id);


--
-- Name: instructors instructors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructors
    ADD CONSTRAINT instructors_pkey PRIMARY KEY (id);


--
-- Name: instructors instructors_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructors
    ADD CONSTRAINT instructors_user_id_key UNIQUE (user_id);


--
-- Name: intake_assessments intake_assessments_child_id_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intake_assessments
    ADD CONSTRAINT intake_assessments_child_id_version_key UNIQUE (child_id, version);


--
-- Name: intake_assessments intake_assessments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intake_assessments
    ADD CONSTRAINT intake_assessments_pkey PRIMARY KEY (id);


--
-- Name: intro_sessions intro_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intro_sessions
    ADD CONSTRAINT intro_sessions_pkey PRIMARY KEY (id);


--
-- Name: join_requests join_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.join_requests
    ADD CONSTRAINT join_requests_pkey PRIMARY KEY (id);


--
-- Name: link_code_attempts link_code_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.link_code_attempts
    ADD CONSTRAINT link_code_attempts_pkey PRIMARY KEY (id);


--
-- Name: measurement_items measurement_items_domain_age_band_source_form_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_items
    ADD CONSTRAINT measurement_items_domain_age_band_source_form_position_key UNIQUE (domain, age_band, source, form, "position");


--
-- Name: measurement_items measurement_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_items
    ADD CONSTRAINT measurement_items_pkey PRIMARY KEY (id);


--
-- Name: measurement_responses measurement_responses_enrollment_id_point_item_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_responses
    ADD CONSTRAINT measurement_responses_enrollment_id_point_item_id_key UNIQUE (enrollment_id, point, item_id);


--
-- Name: measurement_responses measurement_responses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_responses
    ADD CONSTRAINT measurement_responses_pkey PRIMARY KEY (id);


--
-- Name: measurement_reviews measurement_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_reviews
    ADD CONSTRAINT measurement_reviews_pkey PRIMARY KEY (enrollment_id, point);


--
-- Name: measurement_thresholds measurement_thresholds_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_thresholds
    ADD CONSTRAINT measurement_thresholds_pkey PRIMARY KEY (domain, age_band);


--
-- Name: member_link_codes member_link_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_link_codes
    ADD CONSTRAINT member_link_codes_code_key UNIQUE (code);


--
-- Name: member_link_codes member_link_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_link_codes
    ADD CONSTRAINT member_link_codes_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: offering_interests offering_interests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offering_interests
    ADD CONSTRAINT offering_interests_pkey PRIMARY KEY (id);


--
-- Name: offerings offerings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offerings
    ADD CONSTRAINT offerings_pkey PRIMARY KEY (id);


--
-- Name: offerings offerings_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offerings
    ADD CONSTRAINT offerings_slug_key UNIQUE (slug);


--
-- Name: payment_events payment_events_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_event_id_key UNIQUE (event_id);


--
-- Name: payment_events payment_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_pkey PRIMARY KEY (id);


--
-- Name: points_ledger points_ledger_child_id_source_type_source_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_ledger
    ADD CONSTRAINT points_ledger_child_id_source_type_source_id_key UNIQUE (child_id, source_type, source_id);


--
-- Name: points_ledger points_ledger_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_ledger
    ADD CONSTRAINT points_ledger_pkey PRIMARY KEY (id);


--
-- Name: points_rules points_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_rules
    ADD CONSTRAINT points_rules_pkey PRIMARY KEY (key);


--
-- Name: program_plans program_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_plans
    ADD CONSTRAINT program_plans_pkey PRIMARY KEY (id);


--
-- Name: program_plans program_plans_program_id_sessions_count_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_plans
    ADD CONSTRAINT program_plans_program_id_sessions_count_key UNIQUE (program_id, sessions_count);


--
-- Name: program_sessions program_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_sessions
    ADD CONSTRAINT program_sessions_pkey PRIMARY KEY (id);


--
-- Name: program_sessions program_sessions_program_id_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_sessions
    ADD CONSTRAINT program_sessions_program_id_position_key UNIQUE (program_id, "position");


--
-- Name: programs programs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT programs_pkey PRIMARY KEY (id);


--
-- Name: programs programs_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.programs
    ADD CONSTRAINT programs_slug_key UNIQUE (slug);


--
-- Name: purchase_requests purchase_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_pkey PRIMARY KEY (id);


--
-- Name: referral_codes referral_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_code_key UNIQUE (code);


--
-- Name: referral_codes referral_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_pkey PRIMARY KEY (guardian_id);


--
-- Name: seasons seasons_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_pkey PRIMARY KEY (id);


--
-- Name: session_change_requests session_change_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_change_requests
    ADD CONSTRAINT session_change_requests_pkey PRIMARY KEY (id);


--
-- Name: session_feedback session_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_feedback
    ADD CONSTRAINT session_feedback_pkey PRIMARY KEY (id);


--
-- Name: session_feedback session_feedback_session_id_from_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_feedback
    ADD CONSTRAINT session_feedback_session_id_from_role_key UNIQUE (session_id, from_role);


--
-- Name: session_incidents session_incidents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_pkey PRIMARY KEY (id);


--
-- Name: session_qa_reviews session_qa_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_qa_reviews
    ADD CONSTRAINT session_qa_reviews_pkey PRIMARY KEY (id);


--
-- Name: session_reports session_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_reports
    ADD CONSTRAINT session_reports_pkey PRIMARY KEY (id);


--
-- Name: session_reports session_reports_session_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_reports
    ADD CONSTRAINT session_reports_session_id_key UNIQUE (session_id);


--
-- Name: session_swap_requests session_swap_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_pkey PRIMARY KEY (id);


--
-- Name: sessions sessions_enrollment_id_position_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_enrollment_id_position_key UNIQUE (enrollment_id, "position");


--
-- Name: sessions sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_pkey PRIMARY KEY (id);


--
-- Name: signup_attributions signup_attributions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signup_attributions
    ADD CONSTRAINT signup_attributions_pkey PRIMARY KEY (user_id);


--
-- Name: site_settings site_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_settings
    ADD CONSTRAINT site_settings_pkey PRIMARY KEY (key);


--
-- Name: site_text_versions site_text_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_text_versions
    ADD CONSTRAINT site_text_versions_pkey PRIMARY KEY (id);


--
-- Name: site_texts site_texts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_texts
    ADD CONSTRAINT site_texts_pkey PRIMARY KEY (key);


--
-- Name: trainer_accreditations trainer_accreditations_instructor_id_domain_age_band_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_accreditations
    ADD CONSTRAINT trainer_accreditations_instructor_id_domain_age_band_key UNIQUE (instructor_id, domain, age_band);


--
-- Name: trainer_accreditations trainer_accreditations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_accreditations
    ADD CONSTRAINT trainer_accreditations_pkey PRIMARY KEY (id);


--
-- Name: trainer_messages trainer_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_messages
    ADD CONSTRAINT trainer_messages_pkey PRIMARY KEY (id);


--
-- Name: trainer_pipeline_steps trainer_pipeline_steps_instructor_id_step_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_pipeline_steps
    ADD CONSTRAINT trainer_pipeline_steps_instructor_id_step_key UNIQUE (instructor_id, step);


--
-- Name: trainer_pipeline_steps trainer_pipeline_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_pipeline_steps
    ADD CONSTRAINT trainer_pipeline_steps_pkey PRIMARY KEY (id);


--
-- Name: trainer_safeguarding trainer_safeguarding_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_safeguarding
    ADD CONSTRAINT trainer_safeguarding_pkey PRIMARY KEY (instructor_id);


--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (id);


--
-- Name: weekly_reports weekly_reports_child_id_week_start_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_child_id_week_start_key UNIQUE (child_id, week_start);


--
-- Name: weekly_reports weekly_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_pkey PRIMARY KEY (id);


--
-- Name: workshop_bookings workshop_bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_bookings
    ADD CONSTRAINT workshop_bookings_pkey PRIMARY KEY (id);


--
-- Name: workshop_sessions workshop_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_sessions
    ADD CONSTRAINT workshop_sessions_pkey PRIMARY KEY (id);


--
-- Name: ad_stats_daily_day_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ad_stats_daily_day_idx ON public.ad_stats_daily USING btree (day);


--
-- Name: ads_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ads_created_by_idx ON public.ads USING btree (created_by);


--
-- Name: ads_live_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ads_live_idx ON public.ads USING btree (is_active, starts_at, ends_at);


--
-- Name: audit_logs_actor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_actor_idx ON public.audit_logs USING btree (actor_id);


--
-- Name: audit_logs_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_created_idx ON public.audit_logs USING btree (created_at DESC);


--
-- Name: audit_logs_entity_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_logs_entity_idx ON public.audit_logs USING btree (entity, entity_id);


--
-- Name: challenge_assignments_child_answered_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_assignments_child_answered_idx ON public.challenge_assignments USING btree (child_id, answered_at DESC) WHERE (status = 'answered'::public.assignment_status);


--
-- Name: challenge_assignments_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_assignments_enrollment_idx ON public.challenge_assignments USING btree (enrollment_id);


--
-- Name: challenge_assignments_item_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_assignments_item_idx ON public.challenge_assignments USING btree (item_id);


--
-- Name: challenge_items_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_items_created_by_idx ON public.challenge_items USING btree (created_by);


--
-- Name: challenge_items_pick_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_items_pick_idx ON public.challenge_items USING btree (age_band, domain, status, program_session_id);


--
-- Name: challenge_items_program_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_items_program_session_idx ON public.challenge_items USING btree (program_session_id);


--
-- Name: challenge_items_reviewed_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX challenge_items_reviewed_by_idx ON public.challenge_items USING btree (reviewed_by);


--
-- Name: child_badges_badge_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX child_badges_badge_idx ON public.child_badges USING btree (badge_id);


--
-- Name: child_profiles_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX child_profiles_guardian_idx ON public.child_profiles USING btree (guardian_id);


--
-- Name: coach_messages_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_messages_child_idx ON public.coach_messages USING btree (child_id, week_start DESC);


--
-- Name: coach_messages_hidden_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_messages_hidden_by_idx ON public.coach_messages USING btree (hidden_by) WHERE (hidden_by IS NOT NULL);


--
-- Name: coach_messages_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_messages_instructor_idx ON public.coach_messages USING btree (instructor_id) WHERE (instructor_id IS NOT NULL);


--
-- Name: coach_observations_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_observations_child_idx ON public.coach_observations USING btree (child_id);


--
-- Name: coach_observations_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX coach_observations_instructor_idx ON public.coach_observations USING btree (instructor_id);


--
-- Name: content_imports_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_imports_created_by_idx ON public.content_imports USING btree (created_by);


--
-- Name: content_imports_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_imports_created_idx ON public.content_imports USING btree (created_at DESC);


--
-- Name: daily_activities_assignment_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX daily_activities_assignment_uidx ON public.daily_activities USING btree (challenge_assignment_id) WHERE (challenge_assignment_id IS NOT NULL);


--
-- Name: daily_activities_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX daily_activities_child_idx ON public.daily_activities USING btree (child_id, assigned_for DESC);


--
-- Name: daily_activities_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX daily_activities_enrollment_idx ON public.daily_activities USING btree (enrollment_id);


--
-- Name: daily_activities_program_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX daily_activities_program_session_idx ON public.daily_activities USING btree (program_session_id);


--
-- Name: data_requests_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX data_requests_child_idx ON public.data_requests USING btree (child_id);


--
-- Name: data_requests_handled_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX data_requests_handled_by_idx ON public.data_requests USING btree (handled_by);


--
-- Name: data_requests_open_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX data_requests_open_uq ON public.data_requests USING btree (requester_id, kind, COALESCE(child_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE (status = ANY (ARRAY['open'::text, 'in_review'::text]));


--
-- Name: data_requests_requester_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX data_requests_requester_idx ON public.data_requests USING btree (requester_id, created_at DESC);


--
-- Name: data_requests_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX data_requests_status_idx ON public.data_requests USING btree (status, created_at DESC);


--
-- Name: engagement_items_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX engagement_items_created_by_idx ON public.engagement_items USING btree (created_by);


--
-- Name: engagement_items_program_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX engagement_items_program_session_idx ON public.engagement_items USING btree (program_session_id);


--
-- Name: enrollment_installments_confirmed_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollment_installments_confirmed_by_idx ON public.enrollment_installments USING btree (confirmed_by);


--
-- Name: enrollment_installments_due_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollment_installments_due_idx ON public.enrollment_installments USING btree (due_on) WHERE (status = 'pending'::text);


--
-- Name: enrollments_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_child_idx ON public.enrollments USING btree (child_id);


--
-- Name: enrollments_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_guardian_idx ON public.enrollments USING btree (guardian_id);


--
-- Name: enrollments_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_instructor_idx ON public.enrollments USING btree (instructor_id);


--
-- Name: enrollments_one_open_per_child_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX enrollments_one_open_per_child_plan ON public.enrollments USING btree (child_id, plan_id) WHERE (status = ANY (ARRAY['pending_payment'::public.enrollment_status, 'awaiting_verification'::public.enrollment_status, 'active'::public.enrollment_status, 'paused'::public.enrollment_status]));


--
-- Name: enrollments_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_plan_idx ON public.enrollments USING btree (plan_id);


--
-- Name: enrollments_preferred_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_preferred_instructor_idx ON public.enrollments USING btree (preferred_instructor_id);


--
-- Name: enrollments_scheme_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX enrollments_scheme_idx ON public.enrollments USING btree (installment_scheme_id);


--
-- Name: faq_items_listing_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX faq_items_listing_idx ON public.faq_items USING btree (is_published, sort_order);


--
-- Name: installment_schemes_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX installment_schemes_created_by_idx ON public.installment_schemes USING btree (created_by);


--
-- Name: instructor_absences_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_absences_instructor_idx ON public.instructor_absences USING btree (instructor_id, original_scheduled_at);


--
-- Name: instructor_absences_recorded_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_absences_recorded_by_idx ON public.instructor_absences USING btree (recorded_by);


--
-- Name: instructor_absences_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_absences_session_idx ON public.instructor_absences USING btree (session_id);


--
-- Name: instructor_profile_requests_one_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX instructor_profile_requests_one_pending ON public.instructor_profile_requests USING btree (instructor_id) WHERE (status = 'pending'::text);


--
-- Name: instructor_profile_requests_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX instructor_profile_requests_status_idx ON public.instructor_profile_requests USING btree (status, created_at DESC);


--
-- Name: intake_assessments_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intake_assessments_guardian_idx ON public.intake_assessments USING btree (guardian_id);


--
-- Name: intro_sessions_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intro_sessions_child_idx ON public.intro_sessions USING btree (child_id);


--
-- Name: intro_sessions_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intro_sessions_guardian_idx ON public.intro_sessions USING btree (guardian_id);


--
-- Name: intro_sessions_handled_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intro_sessions_handled_by_idx ON public.intro_sessions USING btree (handled_by) WHERE (handled_by IS NOT NULL);


--
-- Name: intro_sessions_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX intro_sessions_instructor_idx ON public.intro_sessions USING btree (instructor_id) WHERE (instructor_id IS NOT NULL);


--
-- Name: intro_sessions_open_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX intro_sessions_open_uq ON public.intro_sessions USING btree (child_id) WHERE (status = ANY (ARRAY['new'::text, 'scheduled'::text]));


--
-- Name: join_requests_open_email_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX join_requests_open_email_uq ON public.join_requests USING btree (email) WHERE (status = ANY (ARRAY['new'::text, 'reviewing'::text]));


--
-- Name: join_requests_open_phone_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX join_requests_open_phone_uq ON public.join_requests USING btree (phone) WHERE (status = ANY (ARRAY['new'::text, 'reviewing'::text]));


--
-- Name: join_requests_reviewed_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX join_requests_reviewed_by_idx ON public.join_requests USING btree (reviewed_by);


--
-- Name: join_requests_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX join_requests_status_idx ON public.join_requests USING btree (status, created_at DESC);


--
-- Name: join_requests_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX join_requests_user_idx ON public.join_requests USING btree (user_id);


--
-- Name: link_code_attempts_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX link_code_attempts_guardian_idx ON public.link_code_attempts USING btree (guardian_id, attempted_at DESC);


--
-- Name: measurement_items_approved_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX measurement_items_approved_by_idx ON public.measurement_items USING btree (approved_by);


--
-- Name: measurement_responses_item_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX measurement_responses_item_idx ON public.measurement_responses USING btree (item_id);


--
-- Name: measurement_responses_respondent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX measurement_responses_respondent_idx ON public.measurement_responses USING btree (respondent_id);


--
-- Name: measurement_reviews_reviewed_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX measurement_reviews_reviewed_by_idx ON public.measurement_reviews USING btree (reviewed_by);


--
-- Name: measurement_thresholds_updated_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX measurement_thresholds_updated_by_idx ON public.measurement_thresholds USING btree (updated_by);


--
-- Name: member_link_codes_member_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX member_link_codes_member_idx ON public.member_link_codes USING btree (member_id);


--
-- Name: notifications_recipient_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_recipient_idx ON public.notifications USING btree (recipient_id, created_at DESC);


--
-- Name: offering_interests_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offering_interests_child_idx ON public.offering_interests USING btree (child_id);


--
-- Name: offering_interests_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offering_interests_guardian_idx ON public.offering_interests USING btree (guardian_id, created_at DESC);


--
-- Name: offering_interests_handled_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offering_interests_handled_by_idx ON public.offering_interests USING btree (handled_by);


--
-- Name: offering_interests_offering_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offering_interests_offering_idx ON public.offering_interests USING btree (offering_id, status);


--
-- Name: offering_interests_open_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX offering_interests_open_uq ON public.offering_interests USING btree (offering_id, guardian_id) WHERE (status <> 'closed'::text);


--
-- Name: offerings_listing_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX offerings_listing_idx ON public.offerings USING btree (status, kind, sort_order);


--
-- Name: payment_events_installment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX payment_events_installment_idx ON public.payment_events USING btree (installment_id);


--
-- Name: points_ledger_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX points_ledger_child_idx ON public.points_ledger USING btree (child_id, created_at DESC);


--
-- Name: program_sessions_approved_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX program_sessions_approved_by_idx ON public.program_sessions USING btree (approved_by);


--
-- Name: purchase_requests_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchase_requests_child_idx ON public.purchase_requests USING btree (child_id);


--
-- Name: purchase_requests_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchase_requests_guardian_idx ON public.purchase_requests USING btree (guardian_id, status, created_at DESC);


--
-- Name: purchase_requests_one_pending_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX purchase_requests_one_pending_plan ON public.purchase_requests USING btree (child_id, plan_id) WHERE ((status = 'pending'::text) AND (kind = 'plan'::text));


--
-- Name: purchase_requests_one_pending_session; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX purchase_requests_one_pending_session ON public.purchase_requests USING btree (child_id, session_id) WHERE ((status = 'pending'::text) AND (kind = 'workshop'::text));


--
-- Name: purchase_requests_plan_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchase_requests_plan_idx ON public.purchase_requests USING btree (plan_id) WHERE (plan_id IS NOT NULL);


--
-- Name: purchase_requests_requester_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchase_requests_requester_idx ON public.purchase_requests USING btree (requested_by, created_at DESC);


--
-- Name: purchase_requests_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX purchase_requests_session_idx ON public.purchase_requests USING btree (session_id) WHERE (session_id IS NOT NULL);


--
-- Name: seasons_created_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX seasons_created_by_idx ON public.seasons USING btree (created_by);


--
-- Name: seasons_dates_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX seasons_dates_idx ON public.seasons USING btree (starts_on, ends_on) WHERE is_active;


--
-- Name: session_change_requests_decided_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_change_requests_decided_idx ON public.session_change_requests USING btree (decided_by);


--
-- Name: session_change_requests_one_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX session_change_requests_one_pending ON public.session_change_requests USING btree (session_id) WHERE (status = 'pending'::public.change_request_status);


--
-- Name: session_change_requests_requester_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_change_requests_requester_idx ON public.session_change_requests USING btree (requester_id);


--
-- Name: session_change_requests_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_change_requests_session_idx ON public.session_change_requests USING btree (session_id, status);


--
-- Name: session_feedback_reviewer_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_feedback_reviewer_idx ON public.session_feedback USING btree (reviewer_id);


--
-- Name: session_incidents_child_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_child_idx ON public.session_incidents USING btree (child_id);


--
-- Name: session_incidents_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_enrollment_idx ON public.session_incidents USING btree (enrollment_id);


--
-- Name: session_incidents_handler_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_handler_idx ON public.session_incidents USING btree (handler_id) WHERE (handler_id IS NOT NULL);


--
-- Name: session_incidents_reporter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_reporter_idx ON public.session_incidents USING btree (reporter_id);


--
-- Name: session_incidents_resolved_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_resolved_by_idx ON public.session_incidents USING btree (resolved_by);


--
-- Name: session_incidents_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_session_idx ON public.session_incidents USING btree (session_id);


--
-- Name: session_incidents_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_status_idx ON public.session_incidents USING btree (status, severity, created_at DESC);


--
-- Name: session_incidents_triaged_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_incidents_triaged_by_idx ON public.session_incidents USING btree (triaged_by) WHERE (triaged_by IS NOT NULL);


--
-- Name: session_qa_reviews_reviewer_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_qa_reviews_reviewer_idx ON public.session_qa_reviews USING btree (reviewer_id);


--
-- Name: session_qa_reviews_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_qa_reviews_session_idx ON public.session_qa_reviews USING btree (session_id);


--
-- Name: session_reports_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_reports_instructor_idx ON public.session_reports USING btree (instructor_id);


--
-- Name: session_swap_requests_decided_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_decided_by_idx ON public.session_swap_requests USING btree (decided_by);


--
-- Name: session_swap_requests_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_enrollment_idx ON public.session_swap_requests USING btree (enrollment_id, status);


--
-- Name: session_swap_requests_from_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_from_idx ON public.session_swap_requests USING btree (from_program_session_id);


--
-- Name: session_swap_requests_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_instructor_idx ON public.session_swap_requests USING btree (instructor_id, status);


--
-- Name: session_swap_requests_one_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX session_swap_requests_one_pending ON public.session_swap_requests USING btree (session_id) WHERE (status = 'pending'::text);


--
-- Name: session_swap_requests_partner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_partner_idx ON public.session_swap_requests USING btree (partner_session_id);


--
-- Name: session_swap_requests_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_swap_requests_to_idx ON public.session_swap_requests USING btree (to_program_session_id);


--
-- Name: sessions_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_enrollment_idx ON public.sessions USING btree (enrollment_id);


--
-- Name: sessions_instructor_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_instructor_time_idx ON public.sessions USING btree (instructor_id, scheduled_at);


--
-- Name: sessions_program_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_program_session_idx ON public.sessions USING btree (program_session_id);


--
-- Name: sessions_scheduled_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX sessions_scheduled_idx ON public.sessions USING btree (scheduled_at) WHERE (status = ANY (ARRAY['pending'::public.session_status, 'scheduled'::public.session_status, 'confirmed'::public.session_status]));


--
-- Name: signup_attributions_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX signup_attributions_created_idx ON public.signup_attributions USING btree (created_at);


--
-- Name: signup_attributions_referral_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX signup_attributions_referral_idx ON public.signup_attributions USING btree (referral_code) WHERE (referral_code IS NOT NULL);


--
-- Name: site_settings_updated_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX site_settings_updated_by_idx ON public.site_settings USING btree (updated_by);


--
-- Name: site_text_versions_changed_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX site_text_versions_changed_by_idx ON public.site_text_versions USING btree (changed_by);


--
-- Name: site_text_versions_key_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX site_text_versions_key_idx ON public.site_text_versions USING btree (key, changed_at DESC);


--
-- Name: site_texts_updated_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX site_texts_updated_by_idx ON public.site_texts USING btree (updated_by);


--
-- Name: trainer_accreditations_certified_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_accreditations_certified_idx ON public.trainer_accreditations USING btree (certified_by);


--
-- Name: trainer_messages_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_messages_guardian_idx ON public.trainer_messages USING btree (guardian_id);


--
-- Name: trainer_messages_hidden_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_messages_hidden_by_idx ON public.trainer_messages USING btree (hidden_by) WHERE (hidden_by IS NOT NULL);


--
-- Name: trainer_messages_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_messages_instructor_idx ON public.trainer_messages USING btree (instructor_id) WHERE (instructor_id IS NOT NULL);


--
-- Name: trainer_messages_thread_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_messages_thread_idx ON public.trainer_messages USING btree (enrollment_id, created_at);


--
-- Name: trainer_messages_unread_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_messages_unread_idx ON public.trainer_messages USING btree (enrollment_id, sender) WHERE (read_at IS NULL);


--
-- Name: trainer_pipeline_steps_recorded_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_pipeline_steps_recorded_by_idx ON public.trainer_pipeline_steps USING btree (recorded_by);


--
-- Name: trainer_safeguarding_recorded_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX trainer_safeguarding_recorded_by_idx ON public.trainer_safeguarding USING btree (module_recorded_by);


--
-- Name: user_profiles_admin_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_profiles_admin_role_idx ON public.user_profiles USING btree (admin_role_id);


--
-- Name: user_profiles_role_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_profiles_role_idx ON public.user_profiles USING btree (role);


--
-- Name: weekly_reports_enrollment_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX weekly_reports_enrollment_idx ON public.weekly_reports USING btree (enrollment_id);


--
-- Name: weekly_reports_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX weekly_reports_guardian_idx ON public.weekly_reports USING btree (guardian_id, week_start DESC);


--
-- Name: weekly_reports_instructor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX weekly_reports_instructor_idx ON public.weekly_reports USING btree (instructor_id, status) WHERE (instructor_id IS NOT NULL);


--
-- Name: weekly_reports_published_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX weekly_reports_published_by_idx ON public.weekly_reports USING btree (published_by) WHERE (published_by IS NOT NULL);


--
-- Name: workshop_bookings_active_uniq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX workshop_bookings_active_uniq ON public.workshop_bookings USING btree (session_id, guardian_id, COALESCE(child_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE (status <> 'cancelled'::text);


--
-- Name: workshop_bookings_guardian_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workshop_bookings_guardian_idx ON public.workshop_bookings USING btree (guardian_id, created_at DESC);


--
-- Name: workshop_bookings_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workshop_bookings_session_idx ON public.workshop_bookings USING btree (session_id, status);


--
-- Name: workshop_sessions_offering_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workshop_sessions_offering_idx ON public.workshop_sessions USING btree (offering_id, starts_at);


--
-- Name: workshop_sessions_upcoming_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX workshop_sessions_upcoming_idx ON public.workshop_sessions USING btree (starts_at) WHERE (status = 'scheduled'::text);


--
-- Name: trainer_accreditations accreditations_pipeline_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER accreditations_pipeline_guard_trg BEFORE INSERT OR UPDATE ON public.trainer_accreditations FOR EACH ROW EXECUTE FUNCTION public.accreditations_pipeline_guard();


--
-- Name: ads ads_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ads_audit AFTER UPDATE ON public.ads FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('is_active', 'starts_at', 'ends_at', 'placements', 'link_url');


--
-- Name: ads ads_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ads_touch BEFORE UPDATE ON public.ads FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: challenge_items challenge_items_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER challenge_items_audit AFTER UPDATE ON public.challenge_items FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('status');


--
-- Name: challenge_items challenge_items_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER challenge_items_guard_trg BEFORE INSERT OR UPDATE ON public.challenge_items FOR EACH ROW EXECUTE FUNCTION public.challenge_items_guard();


--
-- Name: challenge_items challenge_items_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER challenge_items_touch BEFORE UPDATE ON public.challenge_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: child_profiles child_profiles_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER child_profiles_guard_trg BEFORE INSERT OR UPDATE ON public.child_profiles FOR EACH ROW EXECUTE FUNCTION public.child_profiles_guard();


--
-- Name: coach_messages coach_messages_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER coach_messages_audit AFTER UPDATE ON public.coach_messages FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('hidden_at');


--
-- Name: coach_messages coach_messages_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER coach_messages_touch BEFORE UPDATE ON public.coach_messages FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: coach_observations coach_observations_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER coach_observations_touch BEFORE UPDATE ON public.coach_observations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: data_requests data_requests_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER data_requests_touch BEFORE UPDATE ON public.data_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: discount_codes discount_codes_audit_insert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER discount_codes_audit_insert AFTER INSERT ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION public.discount_codes_after_insert_audit();


--
-- Name: discount_codes discount_codes_audit_update; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER discount_codes_audit_update AFTER UPDATE ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('is_active', 'max_uses', 'valid_from', 'valid_until');


--
-- Name: discount_codes discount_codes_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER discount_codes_guard_trg BEFORE UPDATE ON public.discount_codes FOR EACH ROW EXECUTE FUNCTION public.discount_codes_guard();


--
-- Name: engagement_items engagement_items_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER engagement_items_touch BEFORE UPDATE ON public.engagement_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: enrollment_installments enrollment_installments_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollment_installments_touch BEFORE UPDATE ON public.enrollment_installments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: enrollments enrollments_after_activate_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_after_activate_trg AFTER UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_after_activate();


--
-- Name: enrollments enrollments_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_audit AFTER UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('status', 'discount_amount', 'instructor_id');


--
-- Name: enrollments enrollments_before_insert_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_before_insert_trg BEFORE INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_before_insert();


--
-- Name: enrollments enrollments_before_update_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_before_update_trg BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_before_update();


--
-- Name: enrollments enrollments_check_instructor_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_check_instructor_trg BEFORE INSERT OR UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_check_instructor();


--
-- Name: enrollments enrollments_discount_limit_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_discount_limit_trg BEFORE INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_discount_limit();


--
-- Name: enrollments enrollments_make_installments_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_make_installments_trg AFTER INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_make_installments();


--
-- Name: enrollments enrollments_recording_consent_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_recording_consent_guard_trg BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_recording_consent_guard();


--
-- Name: enrollments enrollments_release_discount_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_release_discount_trg AFTER UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_release_discount();


--
-- Name: enrollments enrollments_scheme_check_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_scheme_check_trg BEFORE INSERT ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_scheme_check();


--
-- Name: enrollments enrollments_scheme_immutable_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_scheme_immutable_trg BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_scheme_immutable();


--
-- Name: enrollments enrollments_sync_installments_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER enrollments_sync_installments_trg AFTER UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.enrollments_sync_installments();


--
-- Name: faq_items faq_items_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER faq_items_audit AFTER UPDATE ON public.faq_items FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('is_published', 'question', 'answer');


--
-- Name: faq_items faq_items_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER faq_items_touch BEFORE UPDATE ON public.faq_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: installment_schemes installment_schemes_audit_update; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER installment_schemes_audit_update AFTER UPDATE ON public.installment_schemes FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('name', 'percents', 'interval_days', 'is_active');


--
-- Name: installment_schemes installment_schemes_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER installment_schemes_touch BEFORE UPDATE ON public.installment_schemes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: instructors instructors_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER instructors_guard_trg BEFORE UPDATE ON public.instructors FOR EACH ROW EXECUTE FUNCTION public.instructors_guard();


--
-- Name: instructors instructors_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER instructors_touch BEFORE UPDATE ON public.instructors FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: intake_assessments intake_assessments_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER intake_assessments_touch BEFORE UPDATE ON public.intake_assessments FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: intro_sessions intro_sessions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER intro_sessions_touch BEFORE UPDATE ON public.intro_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: join_requests join_requests_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER join_requests_touch BEFORE UPDATE ON public.join_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: notifications notifications_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notifications_guard_trg BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.notifications_guard();


--
-- Name: offering_interests offering_interests_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER offering_interests_touch BEFORE UPDATE ON public.offering_interests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: offerings offerings_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER offerings_audit AFTER UPDATE ON public.offerings FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('status');


--
-- Name: offerings offerings_stamp; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER offerings_stamp BEFORE INSERT OR UPDATE ON public.offerings FOR EACH ROW EXECUTE FUNCTION public.offerings_stamp();


--
-- Name: points_ledger points_ledger_immutable_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER points_ledger_immutable_trg BEFORE DELETE OR UPDATE ON public.points_ledger FOR EACH ROW EXECUTE FUNCTION public.points_ledger_immutable();


--
-- Name: program_plans program_plans_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER program_plans_audit AFTER UPDATE ON public.program_plans FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('is_active', 'price_total');


--
-- Name: program_plans program_plans_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER program_plans_guard_trg BEFORE INSERT OR UPDATE ON public.program_plans FOR EACH ROW EXECUTE FUNCTION public.program_plans_guard();


--
-- Name: program_sessions program_sessions_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER program_sessions_audit AFTER UPDATE ON public.program_sessions FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('status');


--
-- Name: program_sessions program_sessions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER program_sessions_touch BEFORE UPDATE ON public.program_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: programs programs_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER programs_touch BEFORE UPDATE ON public.programs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: seasons seasons_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER seasons_touch BEFORE UPDATE ON public.seasons FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: session_incidents session_incidents_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER session_incidents_guard_trg BEFORE UPDATE ON public.session_incidents FOR EACH ROW EXECUTE FUNCTION public.session_incidents_guard();


--
-- Name: session_reports session_reports_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER session_reports_touch BEFORE UPDATE ON public.session_reports FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: sessions sessions_reset_reminder_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sessions_reset_reminder_trg BEFORE UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.sessions_reset_reminder();


--
-- Name: sessions sessions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sessions_touch BEFORE UPDATE ON public.sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: site_texts site_texts_audit_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER site_texts_audit_trg AFTER INSERT OR UPDATE ON public.site_texts FOR EACH ROW EXECUTE FUNCTION public.site_texts_audit();


--
-- Name: trainer_messages trainer_messages_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trainer_messages_audit AFTER UPDATE ON public.trainer_messages FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('hidden_at');


--
-- Name: user_profiles user_profiles_audit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_profiles_audit AFTER UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('role', 'admin_role_id', 'suspended_at', 'archived_at');


--
-- Name: user_profiles user_profiles_guard_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_profiles_guard_trg BEFORE UPDATE ON public.user_profiles FOR EACH ROW EXECUTE FUNCTION public.user_profiles_guard();


--
-- Name: weekly_reports weekly_reports_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER weekly_reports_touch BEFORE UPDATE ON public.weekly_reports FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ad_stats_daily ad_stats_daily_ad_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ad_stats_daily
    ADD CONSTRAINT ad_stats_daily_ad_id_fkey FOREIGN KEY (ad_id) REFERENCES public.ads(id) ON DELETE CASCADE;


--
-- Name: ads ads_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ads
    ADD CONSTRAINT ads_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: audit_logs audit_logs_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: challenge_answer_keys challenge_answer_keys_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_answer_keys
    ADD CONSTRAINT challenge_answer_keys_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.challenge_items(id) ON DELETE CASCADE;


--
-- Name: challenge_assignments challenge_assignments_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_assignments
    ADD CONSTRAINT challenge_assignments_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: challenge_assignments challenge_assignments_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_assignments
    ADD CONSTRAINT challenge_assignments_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: challenge_assignments challenge_assignments_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_assignments
    ADD CONSTRAINT challenge_assignments_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.challenge_items(id) ON DELETE RESTRICT;


--
-- Name: challenge_items challenge_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_items
    ADD CONSTRAINT challenge_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: challenge_items challenge_items_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_items
    ADD CONSTRAINT challenge_items_program_session_id_fkey FOREIGN KEY (program_session_id) REFERENCES public.program_sessions(id) ON DELETE SET NULL;


--
-- Name: challenge_items challenge_items_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.challenge_items
    ADD CONSTRAINT challenge_items_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: child_badges child_badges_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_badges
    ADD CONSTRAINT child_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE;


--
-- Name: child_badges child_badges_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_badges
    ADD CONSTRAINT child_badges_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: child_profiles child_profiles_account_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_profiles
    ADD CONSTRAINT child_profiles_account_profile_id_fkey FOREIGN KEY (account_profile_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: child_profiles child_profiles_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.child_profiles
    ADD CONSTRAINT child_profiles_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: coach_messages coach_messages_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: coach_messages coach_messages_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: coach_messages coach_messages_hidden_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_hidden_by_fkey FOREIGN KEY (hidden_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: coach_messages coach_messages_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_messages
    ADD CONSTRAINT coach_messages_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: coach_observations coach_observations_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_observations
    ADD CONSTRAINT coach_observations_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: coach_observations coach_observations_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_observations
    ADD CONSTRAINT coach_observations_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE RESTRICT;


--
-- Name: coach_observations coach_observations_intro_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.coach_observations
    ADD CONSTRAINT coach_observations_intro_session_id_fkey FOREIGN KEY (intro_session_id) REFERENCES public.intro_sessions(id) ON DELETE CASCADE;


--
-- Name: content_imports content_imports_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_imports
    ADD CONSTRAINT content_imports_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: daily_activities daily_activities_challenge_assignment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_challenge_assignment_id_fkey FOREIGN KEY (challenge_assignment_id) REFERENCES public.challenge_assignments(id) ON DELETE CASCADE;


--
-- Name: daily_activities daily_activities_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: daily_activities daily_activities_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: daily_activities daily_activities_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_activities
    ADD CONSTRAINT daily_activities_program_session_id_fkey FOREIGN KEY (program_session_id) REFERENCES public.program_sessions(id) ON DELETE SET NULL;


--
-- Name: data_requests data_requests_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_requests
    ADD CONSTRAINT data_requests_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE SET NULL;


--
-- Name: data_requests data_requests_handled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_requests
    ADD CONSTRAINT data_requests_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: data_requests data_requests_requester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.data_requests
    ADD CONSTRAINT data_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: discount_codes discount_codes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount_codes
    ADD CONSTRAINT discount_codes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: engagement_items engagement_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.engagement_items
    ADD CONSTRAINT engagement_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: engagement_items engagement_items_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.engagement_items
    ADD CONSTRAINT engagement_items_program_session_id_fkey FOREIGN KEY (program_session_id) REFERENCES public.program_sessions(id) ON DELETE CASCADE;


--
-- Name: enrollment_installments enrollment_installments_confirmed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_installments
    ADD CONSTRAINT enrollment_installments_confirmed_by_fkey FOREIGN KEY (confirmed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: enrollment_installments enrollment_installments_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollment_installments
    ADD CONSTRAINT enrollment_installments_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: enrollments enrollments_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_discount_code_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_discount_code_id_fkey FOREIGN KEY (discount_code_id) REFERENCES public.discount_codes(id) ON DELETE SET NULL;


--
-- Name: enrollments enrollments_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_installment_scheme_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_installment_scheme_id_fkey FOREIGN KEY (installment_scheme_id) REFERENCES public.installment_schemes(id) ON DELETE SET NULL;


--
-- Name: enrollments enrollments_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: enrollments enrollments_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.program_plans(id) ON DELETE RESTRICT;


--
-- Name: enrollments enrollments_preferred_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_preferred_instructor_id_fkey FOREIGN KEY (preferred_instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: guardian_consents guardian_consents_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guardian_consents
    ADD CONSTRAINT guardian_consents_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: installment_schemes installment_schemes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.installment_schemes
    ADD CONSTRAINT installment_schemes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: instructor_absences instructor_absences_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_absences
    ADD CONSTRAINT instructor_absences_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: instructor_absences instructor_absences_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_absences
    ADD CONSTRAINT instructor_absences_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: instructor_absences instructor_absences_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_absences
    ADD CONSTRAINT instructor_absences_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE SET NULL;


--
-- Name: instructor_profile_requests instructor_profile_requests_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_profile_requests
    ADD CONSTRAINT instructor_profile_requests_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: instructor_profile_requests instructor_profile_requests_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructor_profile_requests
    ADD CONSTRAINT instructor_profile_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: instructors instructors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.instructors
    ADD CONSTRAINT instructors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: intake_assessments intake_assessments_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intake_assessments
    ADD CONSTRAINT intake_assessments_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: intake_assessments intake_assessments_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intake_assessments
    ADD CONSTRAINT intake_assessments_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: intro_sessions intro_sessions_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intro_sessions
    ADD CONSTRAINT intro_sessions_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: intro_sessions intro_sessions_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intro_sessions
    ADD CONSTRAINT intro_sessions_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: intro_sessions intro_sessions_handled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intro_sessions
    ADD CONSTRAINT intro_sessions_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: intro_sessions intro_sessions_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.intro_sessions
    ADD CONSTRAINT intro_sessions_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: join_requests join_requests_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.join_requests
    ADD CONSTRAINT join_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: join_requests join_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.join_requests
    ADD CONSTRAINT join_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: link_code_attempts link_code_attempts_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.link_code_attempts
    ADD CONSTRAINT link_code_attempts_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: measurement_items measurement_items_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_items
    ADD CONSTRAINT measurement_items_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: measurement_responses measurement_responses_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_responses
    ADD CONSTRAINT measurement_responses_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: measurement_responses measurement_responses_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_responses
    ADD CONSTRAINT measurement_responses_item_id_fkey FOREIGN KEY (item_id) REFERENCES public.measurement_items(id) ON DELETE RESTRICT;


--
-- Name: measurement_responses measurement_responses_respondent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_responses
    ADD CONSTRAINT measurement_responses_respondent_id_fkey FOREIGN KEY (respondent_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: measurement_reviews measurement_reviews_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_reviews
    ADD CONSTRAINT measurement_reviews_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: measurement_reviews measurement_reviews_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_reviews
    ADD CONSTRAINT measurement_reviews_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: measurement_thresholds measurement_thresholds_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_thresholds
    ADD CONSTRAINT measurement_thresholds_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: member_link_codes member_link_codes_member_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_link_codes
    ADD CONSTRAINT member_link_codes_member_id_fkey FOREIGN KEY (member_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: member_link_codes member_link_codes_used_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_link_codes
    ADD CONSTRAINT member_link_codes_used_by_fkey FOREIGN KEY (used_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_recipient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_recipient_id_fkey FOREIGN KEY (recipient_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: offering_interests offering_interests_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offering_interests
    ADD CONSTRAINT offering_interests_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE SET NULL;


--
-- Name: offering_interests offering_interests_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offering_interests
    ADD CONSTRAINT offering_interests_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: offering_interests offering_interests_handled_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offering_interests
    ADD CONSTRAINT offering_interests_handled_by_fkey FOREIGN KEY (handled_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: offering_interests offering_interests_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.offering_interests
    ADD CONSTRAINT offering_interests_offering_id_fkey FOREIGN KEY (offering_id) REFERENCES public.offerings(id) ON DELETE CASCADE;


--
-- Name: payment_events payment_events_installment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_installment_id_fkey FOREIGN KEY (installment_id) REFERENCES public.enrollment_installments(id) ON DELETE SET NULL;


--
-- Name: points_ledger points_ledger_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.points_ledger
    ADD CONSTRAINT points_ledger_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: program_plans program_plans_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_plans
    ADD CONSTRAINT program_plans_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.programs(id) ON DELETE CASCADE;


--
-- Name: program_sessions program_sessions_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_sessions
    ADD CONSTRAINT program_sessions_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: program_sessions program_sessions_program_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.program_sessions
    ADD CONSTRAINT program_sessions_program_id_fkey FOREIGN KEY (program_id) REFERENCES public.programs(id) ON DELETE CASCADE;


--
-- Name: purchase_requests purchase_requests_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: purchase_requests purchase_requests_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: purchase_requests purchase_requests_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.program_plans(id) ON DELETE CASCADE;


--
-- Name: purchase_requests purchase_requests_requested_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: purchase_requests purchase_requests_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.purchase_requests
    ADD CONSTRAINT purchase_requests_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.workshop_sessions(id) ON DELETE CASCADE;


--
-- Name: referral_codes referral_codes_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: seasons seasons_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seasons
    ADD CONSTRAINT seasons_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_change_requests session_change_requests_decided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_change_requests
    ADD CONSTRAINT session_change_requests_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_change_requests session_change_requests_requester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_change_requests
    ADD CONSTRAINT session_change_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: session_change_requests session_change_requests_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_change_requests
    ADD CONSTRAINT session_change_requests_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_feedback session_feedback_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_feedback
    ADD CONSTRAINT session_feedback_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: session_feedback session_feedback_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_feedback
    ADD CONSTRAINT session_feedback_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_incidents session_incidents_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: session_incidents session_incidents_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: session_incidents session_incidents_handler_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_handler_id_fkey FOREIGN KEY (handler_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_incidents session_incidents_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: session_incidents session_incidents_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_incidents session_incidents_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_incidents session_incidents_triaged_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_incidents
    ADD CONSTRAINT session_incidents_triaged_by_fkey FOREIGN KEY (triaged_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_qa_reviews session_qa_reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_qa_reviews
    ADD CONSTRAINT session_qa_reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.user_profiles(id) ON DELETE RESTRICT;


--
-- Name: session_qa_reviews session_qa_reviews_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_qa_reviews
    ADD CONSTRAINT session_qa_reviews_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_reports session_reports_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_reports
    ADD CONSTRAINT session_reports_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE RESTRICT;


--
-- Name: session_reports session_reports_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_reports
    ADD CONSTRAINT session_reports_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_swap_requests session_swap_requests_decided_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_decided_by_fkey FOREIGN KEY (decided_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: session_swap_requests session_swap_requests_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: session_swap_requests session_swap_requests_from_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_from_program_session_id_fkey FOREIGN KEY (from_program_session_id) REFERENCES public.program_sessions(id) ON DELETE SET NULL;


--
-- Name: session_swap_requests session_swap_requests_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: session_swap_requests session_swap_requests_partner_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_partner_session_id_fkey FOREIGN KEY (partner_session_id) REFERENCES public.sessions(id) ON DELETE SET NULL;


--
-- Name: session_swap_requests session_swap_requests_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sessions(id) ON DELETE CASCADE;


--
-- Name: session_swap_requests session_swap_requests_to_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session_swap_requests
    ADD CONSTRAINT session_swap_requests_to_program_session_id_fkey FOREIGN KEY (to_program_session_id) REFERENCES public.program_sessions(id) ON DELETE SET NULL;


--
-- Name: sessions sessions_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: sessions sessions_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: sessions sessions_program_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sessions
    ADD CONSTRAINT sessions_program_session_id_fkey FOREIGN KEY (program_session_id) REFERENCES public.program_sessions(id) ON DELETE SET NULL;


--
-- Name: signup_attributions signup_attributions_referral_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signup_attributions
    ADD CONSTRAINT signup_attributions_referral_code_fkey FOREIGN KEY (referral_code) REFERENCES public.referral_codes(code) ON DELETE SET NULL;


--
-- Name: signup_attributions signup_attributions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.signup_attributions
    ADD CONSTRAINT signup_attributions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: site_settings site_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_settings
    ADD CONSTRAINT site_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: site_text_versions site_text_versions_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_text_versions
    ADD CONSTRAINT site_text_versions_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: site_texts site_texts_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.site_texts
    ADD CONSTRAINT site_texts_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: trainer_accreditations trainer_accreditations_certified_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_accreditations
    ADD CONSTRAINT trainer_accreditations_certified_by_fkey FOREIGN KEY (certified_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: trainer_accreditations trainer_accreditations_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_accreditations
    ADD CONSTRAINT trainer_accreditations_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: trainer_messages trainer_messages_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_messages
    ADD CONSTRAINT trainer_messages_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: trainer_messages trainer_messages_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_messages
    ADD CONSTRAINT trainer_messages_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: trainer_messages trainer_messages_hidden_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_messages
    ADD CONSTRAINT trainer_messages_hidden_by_fkey FOREIGN KEY (hidden_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: trainer_messages trainer_messages_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_messages
    ADD CONSTRAINT trainer_messages_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: trainer_pipeline_steps trainer_pipeline_steps_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_pipeline_steps
    ADD CONSTRAINT trainer_pipeline_steps_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: trainer_pipeline_steps trainer_pipeline_steps_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_pipeline_steps
    ADD CONSTRAINT trainer_pipeline_steps_recorded_by_fkey FOREIGN KEY (recorded_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: trainer_safeguarding trainer_safeguarding_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_safeguarding
    ADD CONSTRAINT trainer_safeguarding_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE CASCADE;


--
-- Name: trainer_safeguarding trainer_safeguarding_module_recorded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.trainer_safeguarding
    ADD CONSTRAINT trainer_safeguarding_module_recorded_by_fkey FOREIGN KEY (module_recorded_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: user_profiles user_profiles_admin_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_admin_role_id_fkey FOREIGN KEY (admin_role_id) REFERENCES public.admin_roles(id) ON DELETE SET NULL;


--
-- Name: user_profiles user_profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: weekly_reports weekly_reports_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE CASCADE;


--
-- Name: weekly_reports weekly_reports_enrollment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_enrollment_id_fkey FOREIGN KEY (enrollment_id) REFERENCES public.enrollments(id) ON DELETE CASCADE;


--
-- Name: weekly_reports weekly_reports_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: weekly_reports weekly_reports_instructor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_instructor_id_fkey FOREIGN KEY (instructor_id) REFERENCES public.instructors(id) ON DELETE SET NULL;


--
-- Name: weekly_reports weekly_reports_published_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_reports
    ADD CONSTRAINT weekly_reports_published_by_fkey FOREIGN KEY (published_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: workshop_bookings workshop_bookings_child_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_bookings
    ADD CONSTRAINT workshop_bookings_child_id_fkey FOREIGN KEY (child_id) REFERENCES public.child_profiles(id) ON DELETE SET NULL;


--
-- Name: workshop_bookings workshop_bookings_guardian_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_bookings
    ADD CONSTRAINT workshop_bookings_guardian_id_fkey FOREIGN KEY (guardian_id) REFERENCES public.user_profiles(id) ON DELETE CASCADE;


--
-- Name: workshop_bookings workshop_bookings_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_bookings
    ADD CONSTRAINT workshop_bookings_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.workshop_sessions(id) ON DELETE CASCADE;


--
-- Name: workshop_sessions workshop_sessions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_sessions
    ADD CONSTRAINT workshop_sessions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: workshop_sessions workshop_sessions_host_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_sessions
    ADD CONSTRAINT workshop_sessions_host_id_fkey FOREIGN KEY (host_id) REFERENCES public.user_profiles(id) ON DELETE SET NULL;


--
-- Name: workshop_sessions workshop_sessions_offering_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.workshop_sessions
    ADD CONSTRAINT workshop_sessions_offering_id_fkey FOREIGN KEY (offering_id) REFERENCES public.offerings(id) ON DELETE CASCADE;


--
-- Name: trainer_accreditations accreditations_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accreditations_select_admin ON public.trainer_accreditations FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: trainer_accreditations accreditations_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accreditations_select_own ON public.trainer_accreditations FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: trainer_accreditations accreditations_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY accreditations_write ON public.trainer_accreditations TO authenticated USING (public.has_permission('canManageInstructors'::text)) WITH CHECK (public.has_permission('canManageInstructors'::text));


--
-- Name: ad_stats_daily; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ad_stats_daily ENABLE ROW LEVEL SECURITY;

--
-- Name: ad_stats_daily ad_stats_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ad_stats_select_staff ON public.ad_stats_daily FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: admin_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_roles admin_roles_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY admin_roles_select ON public.admin_roles FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: admin_roles admin_roles_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY admin_roles_write ON public.admin_roles TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());


--
-- Name: ads; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ads ENABLE ROW LEVEL SECURITY;

--
-- Name: ads ads_delete_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ads_delete_staff ON public.ads FOR DELETE TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: ads ads_insert_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ads_insert_staff ON public.ads FOR INSERT TO authenticated WITH CHECK ((public.has_permission('canManageContent'::text) AND (is_active = false)));


--
-- Name: ads ads_select_live; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ads_select_live ON public.ads FOR SELECT TO anon, authenticated USING ((is_active AND ((starts_at IS NULL) OR (starts_at <= now())) AND ((ends_at IS NULL) OR (ends_at > now()))));


--
-- Name: ads ads_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ads_select_staff ON public.ads FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: ads ads_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ads_update_staff ON public.ads FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: challenge_answer_keys answer_keys_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY answer_keys_all ON public.challenge_answer_keys TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: challenge_assignments assignments_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY assignments_select_party ON public.challenge_assignments FOR SELECT TO authenticated USING ((((child_id = ANY (public.my_child_ids())) AND (NOT public.guardian_blocked_from_answer(child_id, item_id))) OR public.instructor_can_see_enrollment(enrollment_id) OR public.is_admin()));


--
-- Name: audit_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_logs audit_logs_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated USING (public.has_permission('canViewReports'::text));


--
-- Name: badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

--
-- Name: badges badges_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY badges_select ON public.badges FOR SELECT TO authenticated USING ((is_active OR public.is_admin()));


--
-- Name: badges badges_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY badges_write ON public.badges TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: challenge_answer_keys; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challenge_answer_keys ENABLE ROW LEVEL SECURITY;

--
-- Name: challenge_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challenge_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: challenge_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.challenge_items ENABLE ROW LEVEL SECURITY;

--
-- Name: challenge_items challenge_items_select_assigned; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY challenge_items_select_assigned ON public.challenge_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.challenge_assignments a
  WHERE ((a.item_id = challenge_items.id) AND (a.child_id = ANY (public.my_child_ids()))))));


--
-- Name: challenge_items challenge_items_select_content; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY challenge_items_select_content ON public.challenge_items FOR SELECT TO authenticated USING ((public.has_permission('canManageContent'::text) OR public.is_admin()));


--
-- Name: challenge_items challenge_items_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY challenge_items_select_instructor ON public.challenge_items FOR SELECT TO authenticated USING (((public.my_instructor_id() IS NOT NULL) AND (status = 'published'::public.challenge_status)));


--
-- Name: challenge_items challenge_items_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY challenge_items_write ON public.challenge_items TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: session_change_requests change_requests_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY change_requests_select ON public.session_change_requests FOR SELECT TO authenticated USING (((requester_id = ( SELECT auth.uid() AS uid)) OR public.has_permission('canManageEnrollments'::text) OR (EXISTS ( SELECT 1
   FROM public.sessions s
  WHERE ((s.id = session_change_requests.session_id) AND ((s.enrollment_id = ANY (public.my_enrollment_ids())) OR (s.instructor_id = public.my_instructor_id())))))));


--
-- Name: child_badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.child_badges ENABLE ROW LEVEL SECURITY;

--
-- Name: child_badges child_badges_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_badges_select_party ON public.child_badges FOR SELECT TO authenticated USING (((child_id = ANY (public.my_child_ids())) OR public.is_admin()));


--
-- Name: child_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.child_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: child_profiles child_profiles_insert_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_insert_guardian ON public.child_profiles FOR INSERT TO authenticated WITH CHECK ((guardian_id = ( SELECT auth.uid() AS uid)));


--
-- Name: child_profiles child_profiles_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_select_admin ON public.child_profiles FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: child_profiles child_profiles_select_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_select_guardian ON public.child_profiles FOR SELECT TO authenticated USING ((guardian_id = ( SELECT auth.uid() AS uid)));


--
-- Name: child_profiles child_profiles_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_select_instructor ON public.child_profiles FOR SELECT TO authenticated USING (public.instructor_can_see_child(id));


--
-- Name: child_profiles child_profiles_select_self; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_select_self ON public.child_profiles FOR SELECT TO authenticated USING ((account_profile_id = ( SELECT auth.uid() AS uid)));


--
-- Name: child_profiles child_profiles_update_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY child_profiles_update_guardian ON public.child_profiles FOR UPDATE TO authenticated USING ((guardian_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((guardian_id = ( SELECT auth.uid() AS uid)));


--
-- Name: coach_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.coach_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: coach_messages coach_messages_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY coach_messages_select_instructor ON public.coach_messages FOR SELECT TO authenticated USING (((hidden_at IS NULL) AND (instructor_id IS NOT NULL) AND (instructor_id = public.my_instructor_id())));


--
-- Name: coach_messages coach_messages_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY coach_messages_select_party ON public.coach_messages FOR SELECT TO authenticated USING (((hidden_at IS NULL) AND (child_id = ANY (public.my_child_ids()))));


--
-- Name: coach_messages coach_messages_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY coach_messages_select_staff ON public.coach_messages FOR SELECT TO authenticated USING ((public.has_permission('canViewReports'::text) OR public.has_permission('canManageUsers'::text)));


--
-- Name: coach_observations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.coach_observations ENABLE ROW LEVEL SECURITY;

--
-- Name: coach_observations coach_observations_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY coach_observations_select_instructor ON public.coach_observations FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: coach_observations coach_observations_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY coach_observations_select_staff ON public.coach_observations FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: content_imports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_imports ENABLE ROW LEVEL SECURITY;

--
-- Name: content_imports content_imports_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY content_imports_delete ON public.content_imports FOR DELETE TO authenticated USING ((public.has_permission('canManageContent'::text) AND (status = 'previewed'::text)));


--
-- Name: content_imports content_imports_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY content_imports_insert ON public.content_imports FOR INSERT TO authenticated WITH CHECK ((public.has_permission('canManageContent'::text) AND (created_by = auth.uid())));


--
-- Name: content_imports content_imports_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY content_imports_select ON public.content_imports FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: content_imports content_imports_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY content_imports_update ON public.content_imports FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: daily_activities; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.daily_activities ENABLE ROW LEVEL SECURITY;

--
-- Name: daily_activities daily_activities_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY daily_activities_select_party ON public.daily_activities FOR SELECT TO authenticated USING (((child_id = ANY (public.my_child_ids())) OR public.instructor_can_see_enrollment(enrollment_id) OR public.is_admin()));


--
-- Name: data_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.data_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: data_requests data_requests_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY data_requests_select_own ON public.data_requests FOR SELECT TO authenticated USING ((requester_id = auth.uid()));


--
-- Name: data_requests data_requests_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY data_requests_select_staff ON public.data_requests FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: discount_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: discount_codes discount_codes_admin_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY discount_codes_admin_all ON public.discount_codes TO authenticated USING (public.has_permission('canManageSettings'::text)) WITH CHECK (public.has_permission('canManageSettings'::text));


--
-- Name: engagement_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.engagement_items ENABLE ROW LEVEL SECURITY;

--
-- Name: engagement_items engagement_items_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY engagement_items_delete ON public.engagement_items FOR DELETE TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: engagement_items engagement_items_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY engagement_items_insert ON public.engagement_items FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: engagement_items engagement_items_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY engagement_items_select ON public.engagement_items FOR SELECT TO authenticated USING ((public.has_permission('canManageContent'::text) OR public.is_admin()));


--
-- Name: engagement_items engagement_items_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY engagement_items_update ON public.engagement_items FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: enrollment_installments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.enrollment_installments ENABLE ROW LEVEL SECURITY;

--
-- Name: enrollment_installments enrollment_installments_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollment_installments_select ON public.enrollment_installments FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM public.enrollments e
  WHERE ((e.id = enrollment_installments.enrollment_id) AND (e.guardian_id = ( SELECT auth.uid() AS uid))))) OR public.has_permission('canConfirmPayments'::text) OR public.has_permission('canManageEnrollments'::text)));


--
-- Name: enrollments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

--
-- Name: enrollments enrollments_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_insert ON public.enrollments FOR INSERT TO authenticated WITH CHECK (((guardian_id = ( SELECT auth.uid() AS uid)) OR public.has_permission('canManageEnrollments'::text)));


--
-- Name: enrollments enrollments_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_select_admin ON public.enrollments FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: enrollments enrollments_select_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_select_guardian ON public.enrollments FOR SELECT TO authenticated USING ((guardian_id = ( SELECT auth.uid() AS uid)));


--
-- Name: enrollments enrollments_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_select_instructor ON public.enrollments FOR SELECT TO authenticated USING (public.instructor_can_see_enrollment(id));


--
-- Name: enrollments enrollments_select_student; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_select_student ON public.enrollments FOR SELECT TO authenticated USING ((child_id = ANY (public.my_child_ids())));


--
-- Name: enrollments enrollments_update_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_update_admin ON public.enrollments FOR UPDATE TO authenticated USING ((public.has_permission('canConfirmPayments'::text) OR public.has_permission('canManageEnrollments'::text))) WITH CHECK ((public.has_permission('canConfirmPayments'::text) OR public.has_permission('canManageEnrollments'::text)));


--
-- Name: enrollments enrollments_update_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY enrollments_update_guardian ON public.enrollments FOR UPDATE TO authenticated USING ((guardian_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((guardian_id = ( SELECT auth.uid() AS uid)));


--
-- Name: faq_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.faq_items ENABLE ROW LEVEL SECURITY;

--
-- Name: faq_items faq_items_delete_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_items_delete_staff ON public.faq_items FOR DELETE TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: faq_items faq_items_insert_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_items_insert_staff ON public.faq_items FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: faq_items faq_items_select_published; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_items_select_published ON public.faq_items FOR SELECT TO anon, authenticated USING (is_published);


--
-- Name: faq_items faq_items_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_items_select_staff ON public.faq_items FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: faq_items faq_items_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_items_update_staff ON public.faq_items FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: session_feedback feedback_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY feedback_select ON public.session_feedback FOR SELECT TO authenticated USING (((reviewer_id = ( SELECT auth.uid() AS uid)) OR public.has_permission('canViewReports'::text) OR public.has_permission('canReviewQuality'::text)));


--
-- Name: guardian_consents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.guardian_consents ENABLE ROW LEVEL SECURITY;

--
-- Name: guardian_consents guardian_consents_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guardian_consents_select_own ON public.guardian_consents FOR SELECT TO authenticated USING ((guardian_id = auth.uid()));


--
-- Name: guardian_consents guardian_consents_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guardian_consents_select_staff ON public.guardian_consents FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: guide_phrases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.guide_phrases ENABLE ROW LEVEL SECURITY;

--
-- Name: guide_phrases guide_phrases_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guide_phrases_delete ON public.guide_phrases FOR DELETE TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: guide_phrases guide_phrases_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guide_phrases_insert ON public.guide_phrases FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: guide_phrases guide_phrases_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guide_phrases_select ON public.guide_phrases FOR SELECT TO authenticated USING ((is_active OR public.has_permission('canManageContent'::text) OR public.is_admin()));


--
-- Name: guide_phrases guide_phrases_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY guide_phrases_update ON public.guide_phrases FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: session_incidents incidents_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY incidents_select ON public.session_incidents FOR SELECT TO authenticated USING (((reporter_id = ( SELECT auth.uid() AS uid)) OR public.has_permission('canManageIncidents'::text)));


--
-- Name: session_incidents incidents_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY incidents_update_staff ON public.session_incidents FOR UPDATE TO authenticated USING (public.has_permission('canManageIncidents'::text)) WITH CHECK (public.has_permission('canManageIncidents'::text));


--
-- Name: installment_schemes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.installment_schemes ENABLE ROW LEVEL SECURITY;

--
-- Name: installment_schemes installment_schemes_admin_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY installment_schemes_admin_all ON public.installment_schemes TO authenticated USING (public.has_permission('canManageSettings'::text)) WITH CHECK (public.has_permission('canManageSettings'::text));


--
-- Name: instructor_absences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.instructor_absences ENABLE ROW LEVEL SECURITY;

--
-- Name: instructor_absences instructor_absences_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructor_absences_select_admin ON public.instructor_absences FOR SELECT TO authenticated USING ((public.has_permission('canManageInstructors'::text) OR public.has_permission('canReviewQuality'::text)));


--
-- Name: instructor_absences instructor_absences_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructor_absences_select_own ON public.instructor_absences FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: instructor_profile_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.instructor_profile_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: instructors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.instructors ENABLE ROW LEVEL SECURITY;

--
-- Name: instructors instructors_select_active; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructors_select_active ON public.instructors FOR SELECT TO authenticated USING ((status = 'active'::public.instructor_status));


--
-- Name: instructors instructors_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructors_select_admin ON public.instructors FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: instructors instructors_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructors_select_own ON public.instructors FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));


--
-- Name: instructors instructors_update_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructors_update_own ON public.instructors FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));


--
-- Name: instructors instructors_write_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY instructors_write_admin ON public.instructors TO authenticated USING (public.has_permission('canManageInstructors'::text)) WITH CHECK (public.has_permission('canManageInstructors'::text));


--
-- Name: intake_assessments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.intake_assessments ENABLE ROW LEVEL SECURITY;

--
-- Name: intake_assessments intake_assessments_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intake_assessments_select_instructor ON public.intake_assessments FOR SELECT TO authenticated USING (public.instructor_can_see_intake(child_id));


--
-- Name: intake_assessments intake_assessments_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intake_assessments_select_own ON public.intake_assessments FOR SELECT TO authenticated USING ((guardian_id = auth.uid()));


--
-- Name: intake_assessments intake_assessments_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intake_assessments_select_staff ON public.intake_assessments FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: intro_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.intro_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: intro_sessions intro_sessions_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intro_sessions_select_instructor ON public.intro_sessions FOR SELECT TO authenticated USING (((instructor_id IS NOT NULL) AND (instructor_id = public.my_instructor_id())));


--
-- Name: intro_sessions intro_sessions_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intro_sessions_select_own ON public.intro_sessions FOR SELECT TO authenticated USING ((guardian_id = auth.uid()));


--
-- Name: intro_sessions intro_sessions_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY intro_sessions_select_staff ON public.intro_sessions FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: join_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.join_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: join_requests join_requests_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY join_requests_select_staff ON public.join_requests FOR SELECT TO authenticated USING (public.has_permission('canManageInstructors'::text));


--
-- Name: join_requests join_requests_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY join_requests_update_staff ON public.join_requests FOR UPDATE TO authenticated USING (public.has_permission('canManageInstructors'::text)) WITH CHECK (public.has_permission('canManageInstructors'::text));


--
-- Name: link_code_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.link_code_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: measurement_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.measurement_items ENABLE ROW LEVEL SECURITY;

--
-- Name: measurement_items measurement_items_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY measurement_items_select_staff ON public.measurement_items FOR SELECT TO authenticated USING ((public.has_permission('canManageContent'::text) OR public.has_permission('canReviewQuality'::text)));


--
-- Name: measurement_responses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.measurement_responses ENABLE ROW LEVEL SECURITY;

--
-- Name: measurement_responses measurement_responses_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY measurement_responses_select_own ON public.measurement_responses FOR SELECT TO authenticated USING ((respondent_id = auth.uid()));


--
-- Name: measurement_responses measurement_responses_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY measurement_responses_select_staff ON public.measurement_responses FOR SELECT TO authenticated USING (public.has_permission('canReviewQuality'::text));


--
-- Name: measurement_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.measurement_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: measurement_reviews measurement_reviews_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY measurement_reviews_select_staff ON public.measurement_reviews FOR SELECT TO authenticated USING ((public.has_permission('canReviewQuality'::text) OR public.has_permission('canManageContent'::text)));


--
-- Name: measurement_thresholds; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.measurement_thresholds ENABLE ROW LEVEL SECURITY;

--
-- Name: measurement_thresholds measurement_thresholds_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY measurement_thresholds_select_staff ON public.measurement_thresholds FOR SELECT TO authenticated USING ((public.has_permission('canManageContent'::text) OR public.has_permission('canReviewQuality'::text)));


--
-- Name: member_link_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.member_link_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: member_link_codes member_link_codes_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY member_link_codes_select_own ON public.member_link_codes FOR SELECT TO authenticated USING ((member_id = auth.uid()));


--
-- Name: member_link_codes member_link_codes_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY member_link_codes_select_staff ON public.member_link_codes FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications notifications_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notifications_select_own ON public.notifications FOR SELECT TO authenticated USING ((recipient_id = ( SELECT auth.uid() AS uid)));


--
-- Name: notifications notifications_update_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notifications_update_own ON public.notifications FOR UPDATE TO authenticated USING ((recipient_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((recipient_id = ( SELECT auth.uid() AS uid)));


--
-- Name: offering_interests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offering_interests ENABLE ROW LEVEL SECURITY;

--
-- Name: offering_interests offering_interests_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offering_interests_select_own ON public.offering_interests FOR SELECT TO authenticated USING ((guardian_id = auth.uid()));


--
-- Name: offering_interests offering_interests_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offering_interests_select_staff ON public.offering_interests FOR SELECT TO authenticated USING (public.has_permission('canManageUsers'::text));


--
-- Name: offerings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.offerings ENABLE ROW LEVEL SECURITY;

--
-- Name: offerings offerings_delete_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offerings_delete_staff ON public.offerings FOR DELETE TO authenticated USING ((public.has_permission('canManageContent'::text) AND (status = 'draft'::text)));


--
-- Name: offerings offerings_insert_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offerings_insert_staff ON public.offerings FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: offerings offerings_select_published; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offerings_select_published ON public.offerings FOR SELECT TO anon, authenticated USING ((status = 'published'::text));


--
-- Name: offerings offerings_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offerings_select_staff ON public.offerings FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: offerings offerings_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY offerings_update_staff ON public.offerings FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: payment_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

--
-- Name: payment_events payment_events_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY payment_events_select ON public.payment_events FOR SELECT TO authenticated USING (public.has_permission('canConfirmPayments'::text));


--
-- Name: trainer_pipeline_steps pipeline_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY pipeline_select_admin ON public.trainer_pipeline_steps FOR SELECT TO authenticated USING (public.has_permission('canManageInstructors'::text));


--
-- Name: trainer_pipeline_steps pipeline_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY pipeline_select_own ON public.trainer_pipeline_steps FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: program_plans plans_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY plans_select_admin ON public.program_plans FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: program_plans plans_select_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY plans_select_public ON public.program_plans FOR SELECT TO anon, authenticated USING ((is_active AND (EXISTS ( SELECT 1
   FROM public.programs p
  WHERE ((p.id = program_plans.program_id) AND p.is_active)))));


--
-- Name: program_plans plans_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY plans_write ON public.program_plans TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: points_ledger; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.points_ledger ENABLE ROW LEVEL SECURITY;

--
-- Name: points_ledger points_ledger_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY points_ledger_select_party ON public.points_ledger FOR SELECT TO authenticated USING (((child_id = ANY (public.my_child_ids())) OR public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.enrollments e
  WHERE ((e.child_id = points_ledger.child_id) AND public.instructor_can_see_enrollment(e.id))))));


--
-- Name: points_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.points_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: points_rules points_rules_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY points_rules_select ON public.points_rules FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: points_rules points_rules_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY points_rules_write ON public.points_rules TO authenticated USING (public.has_permission('canManageSettings'::text)) WITH CHECK (public.has_permission('canManageSettings'::text));


--
-- Name: instructor_profile_requests profile_requests_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_requests_select_admin ON public.instructor_profile_requests FOR SELECT TO authenticated USING (public.has_permission('canManageInstructors'::text));


--
-- Name: instructor_profile_requests profile_requests_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_requests_select_own ON public.instructor_profile_requests FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: program_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.program_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: program_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.program_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: program_sessions program_sessions_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY program_sessions_select_staff ON public.program_sessions FOR SELECT TO authenticated USING ((public.is_admin() OR (public.my_instructor_id() IS NOT NULL)));


--
-- Name: program_sessions program_sessions_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY program_sessions_write ON public.program_sessions TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: programs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.programs ENABLE ROW LEVEL SECURITY;

--
-- Name: programs programs_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programs_select_admin ON public.programs FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: programs programs_select_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programs_select_public ON public.programs FOR SELECT TO anon, authenticated USING (is_active);


--
-- Name: programs programs_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY programs_write ON public.programs TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: purchase_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.purchase_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: session_qa_reviews qa_reviews_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY qa_reviews_all ON public.session_qa_reviews TO authenticated USING (public.has_permission('canReviewQuality'::text)) WITH CHECK ((public.has_permission('canReviewQuality'::text) AND (reviewer_id = ( SELECT auth.uid() AS uid))));


--
-- Name: referral_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: seasons; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;

--
-- Name: seasons seasons_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seasons_delete ON public.seasons FOR DELETE TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: seasons seasons_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seasons_insert ON public.seasons FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: seasons seasons_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seasons_select ON public.seasons FOR SELECT TO authenticated USING ((is_active OR public.has_permission('canManageContent'::text) OR public.is_admin()));


--
-- Name: seasons seasons_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seasons_update ON public.seasons FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: session_change_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_change_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: session_feedback; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_feedback ENABLE ROW LEVEL SECURITY;

--
-- Name: session_incidents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_incidents ENABLE ROW LEVEL SECURITY;

--
-- Name: session_qa_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_qa_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: session_reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_reports ENABLE ROW LEVEL SECURITY;

--
-- Name: session_reports session_reports_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY session_reports_select ON public.session_reports FOR SELECT TO authenticated USING (((instructor_id = public.my_instructor_id()) OR public.is_admin() OR (EXISTS ( SELECT 1
   FROM public.sessions s
  WHERE ((s.id = session_reports.session_id) AND (s.enrollment_id = ANY (public.my_enrollment_ids())))))));


--
-- Name: session_swap_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.session_swap_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: session_swap_requests session_swap_requests_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY session_swap_requests_select_own ON public.session_swap_requests FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: session_swap_requests session_swap_requests_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY session_swap_requests_select_staff ON public.session_swap_requests FOR SELECT TO authenticated USING ((public.has_permission('canReviewQuality'::text) OR public.has_permission('canManageInstructors'::text)));


--
-- Name: sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: sessions sessions_select_party; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY sessions_select_party ON public.sessions FOR SELECT TO authenticated USING (((enrollment_id = ANY (public.my_enrollment_ids())) OR (instructor_id = public.my_instructor_id()) OR public.is_admin()));


--
-- Name: sessions sessions_write_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY sessions_write_admin ON public.sessions TO authenticated USING (public.has_permission('canManageEnrollments'::text)) WITH CHECK (public.has_permission('canManageEnrollments'::text));


--
-- Name: signup_attributions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.signup_attributions ENABLE ROW LEVEL SECURITY;

--
-- Name: site_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: site_settings site_settings_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_settings_select_admin ON public.site_settings FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: site_settings site_settings_select_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_settings_select_public ON public.site_settings FOR SELECT TO anon, authenticated USING (is_public);


--
-- Name: site_settings site_settings_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_settings_write ON public.site_settings TO authenticated USING (public.has_permission('canManageSettings'::text)) WITH CHECK (public.has_permission('canManageSettings'::text));


--
-- Name: site_text_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.site_text_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: site_text_versions site_text_versions_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_text_versions_select ON public.site_text_versions FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: site_texts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.site_texts ENABLE ROW LEVEL SECURITY;

--
-- Name: site_texts site_texts_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_texts_insert ON public.site_texts FOR INSERT TO authenticated WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: site_texts site_texts_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_texts_select_admin ON public.site_texts FOR SELECT TO authenticated USING (public.has_permission('canManageContent'::text));


--
-- Name: site_texts site_texts_select_public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_texts_select_public ON public.site_texts FOR SELECT TO anon, authenticated USING (is_active);


--
-- Name: site_texts site_texts_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY site_texts_update ON public.site_texts FOR UPDATE TO authenticated USING (public.has_permission('canManageContent'::text)) WITH CHECK (public.has_permission('canManageContent'::text));


--
-- Name: trainer_accreditations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trainer_accreditations ENABLE ROW LEVEL SECURITY;

--
-- Name: trainer_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trainer_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: trainer_messages trainer_messages_select_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY trainer_messages_select_guardian ON public.trainer_messages FOR SELECT TO authenticated USING (((hidden_at IS NULL) AND (guardian_id = auth.uid())));


--
-- Name: trainer_messages trainer_messages_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY trainer_messages_select_instructor ON public.trainer_messages FOR SELECT TO authenticated USING (((hidden_at IS NULL) AND public.instructor_assigned_to(enrollment_id)));


--
-- Name: trainer_messages trainer_messages_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY trainer_messages_select_staff ON public.trainer_messages FOR SELECT TO authenticated USING ((public.has_permission('canViewReports'::text) OR public.has_permission('canManageUsers'::text)));


--
-- Name: trainer_pipeline_steps; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trainer_pipeline_steps ENABLE ROW LEVEL SECURITY;

--
-- Name: trainer_safeguarding; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.trainer_safeguarding ENABLE ROW LEVEL SECURITY;

--
-- Name: trainer_safeguarding trainer_safeguarding_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY trainer_safeguarding_select_admin ON public.trainer_safeguarding FOR SELECT TO authenticated USING (public.has_permission('canManageInstructors'::text));


--
-- Name: trainer_safeguarding trainer_safeguarding_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY trainer_safeguarding_select_own ON public.trainer_safeguarding FOR SELECT TO authenticated USING ((instructor_id = public.my_instructor_id()));


--
-- Name: user_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_profiles user_profiles_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_profiles_select_admin ON public.user_profiles FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: user_profiles user_profiles_select_child_account; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_profiles_select_child_account ON public.user_profiles FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.child_profiles c
  WHERE ((c.account_profile_id = user_profiles.id) AND (c.guardian_id = ( SELECT auth.uid() AS uid))))));


--
-- Name: user_profiles user_profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_profiles_select_own ON public.user_profiles FOR SELECT TO authenticated USING ((id = ( SELECT auth.uid() AS uid)));


--
-- Name: user_profiles user_profiles_update_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_profiles_update_admin ON public.user_profiles FOR UPDATE TO authenticated USING (public.has_permission('canManageUsers'::text)) WITH CHECK (public.has_permission('canManageUsers'::text));


--
-- Name: user_profiles user_profiles_update_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_profiles_update_own ON public.user_profiles FOR UPDATE TO authenticated USING ((id = ( SELECT auth.uid() AS uid))) WITH CHECK ((id = ( SELECT auth.uid() AS uid)));


--
-- Name: weekly_reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.weekly_reports ENABLE ROW LEVEL SECURITY;

--
-- Name: weekly_reports weekly_reports_select_guardian; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY weekly_reports_select_guardian ON public.weekly_reports FOR SELECT TO authenticated USING (((guardian_id = auth.uid()) AND (status = 'published'::text)));


--
-- Name: weekly_reports weekly_reports_select_instructor; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY weekly_reports_select_instructor ON public.weekly_reports FOR SELECT TO authenticated USING (((instructor_id IS NOT NULL) AND (instructor_id = public.my_instructor_id())));


--
-- Name: weekly_reports weekly_reports_select_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY weekly_reports_select_staff ON public.weekly_reports FOR SELECT TO authenticated USING ((public.has_permission('canViewReports'::text) OR public.has_permission('canManageUsers'::text)));


--
-- Name: workshop_bookings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workshop_bookings ENABLE ROW LEVEL SECURITY;

--
-- Name: workshop_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.workshop_sessions ENABLE ROW LEVEL SECURITY;


-- ═══════════════════════════════════════════════════════════════
-- ما يخص Supabase (خارج مخطط public)
-- ═══════════════════════════════════════════════════════════════

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger on_auth_user_created_attribution
  after insert on auth.users
  for each row execute function public.record_signup_attribution();

-- حاوية الإيصالات خاصة (8MB؛ صور وPDF)، ولا يقرأ الملف إلا صاحبه أو من يؤكد المدفوعات.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts', 'receipts', false, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy receipts_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy receipts_select_own_or_staff on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_permission('canConfirmPayments')
    )
  );

-- استعادة الصلاحيات الافتراضية للكائنات المستقبلية (كما في Supabase).
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;

reset check_function_bodies;
