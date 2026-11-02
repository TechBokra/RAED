-- ═══════════════════════════════════════════════════════════════
-- البرامج والخطط والتسجيلات والمدربون والجلسات وتقارير الجلسات
-- ═══════════════════════════════════════════════════════════════
--
-- الفكرة:
--   برنامج (فئة عمرية + مجالات) ← خطط (12/36/72 جلسة) ← تسجيل طفل في خطة
--   ← عند تأكيد الدفع تُولَّد جلسات أسبوعية مرتبطة بجلسات المنهج بالترتيب.
--
-- قرارات (docs/decisions.md):
--   • الدفع يدوي: ولي الأمر يرفع الإيصال، والإداري المخوَّل يؤكد.
--   • المبلغ يُحسب في القاعدة من الخطة (لا يأتي من المتصفح).
--   • ربط الجلسة بالمنهج بالترتيب (position) لا بالتاريخ: التأجيل لا يربك المنهج.
--   • مدرب مخصص للطفل، واعتماده بحسب مجال × فئة عمرية.
--
-- ⚠️ لا تُفعَّل خطة قبل أن يكتمل محتوى المنهج المعتمد لعدد جلساتها
--    (مُشغِّل `program_plans_guard`). مثال: لا تُباع خطة 72 جلسة وفي المنهج 36.
--
-- ⚠️ ولي الأمر والطالب لا يقرآن جدول المنهج (program_sessions) في هذه المرحلة:
--    نصوص الأنشطة ملكية فكرية. يُضاف لاحقًا عرض مختصر (عنوان + هدف) عند بناء الواجهة.
--
-- الترتيب: بعد 20261103010000_identity_foundation.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الأنواع ─────────────────────────────────────────────────

create type public.content_domain as enum ('psychological', 'social', 'religious', 'health', 'personal');
create type public.age_band as enum ('6-9', '10-12', '13-15', '16-18');
create type public.instructor_status as enum ('pending_training', 'pending_approval', 'active', 'suspended');
create type public.enrollment_status as enum (
  'pending_payment', 'awaiting_verification', 'active', 'paused', 'completed', 'cancelled'
);
create type public.session_status as enum (
  'unscheduled',        -- لا موعد بعد
  'pending',            -- الموعد مُحتسَب ولم يُثبَّت
  'scheduled',          -- موعد مُثبَّت
  'confirmed',
  'completed',
  'missed_student',     -- غياب الطالب (تُحتسب)
  'missed_instructor',  -- غياب المدرب (تُعوَّض)
  'cancelled'
);

-- ── ٢) الفئة العمرية من تاريخ الميلاد ──────────────────────────
-- نفس الحساب في كل مكان (لا يختارها المستخدم). خارج 6–18 → null.

create or replace function public.age_band_for(birth date, on_date date default current_date)
returns public.age_band language sql immutable as $$
  select case
    when birth is null then null
    when date_part('year', age(on_date, birth)) between 6 and 9  then '6-9'::public.age_band
    when date_part('year', age(on_date, birth)) between 10 and 12 then '10-12'::public.age_band
    when date_part('year', age(on_date, birth)) between 13 and 15 then '13-15'::public.age_band
    when date_part('year', age(on_date, birth)) between 16 and 18 then '16-18'::public.age_band
    else null
  end
$$;

-- ── ٣) المدربون ────────────────────────────────────────────────

create table public.instructors (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null unique references public.user_profiles (id) on delete cascade,
  display_name     text not null check (char_length(btrim(display_name)) between 1 and 120),
  bio              text,
  specialties      text[] not null default '{}',
  years_experience integer check (years_experience is null or years_experience between 0 and 60),
  status           public.instructor_status not null default 'pending_training',
  -- جدول الأسبوع: [{"day":1..7 (ISO، الإثنين=1), "from":"17:00", "to":"20:00"}]
  weekly_schedule  jsonb not null default '[]'::jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- اعتماد المدرب لمجال × فئة (قرار: المدرب يُعتمد حسب التخصص والعمر)
create table public.trainer_accreditations (
  id            uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  domain        public.content_domain not null,
  age_band      public.age_band not null,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'revoked')),
  certified_at  timestamptz,
  certified_by  uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (instructor_id, domain, age_band)
);

-- ── ٤) البرامج والخطط والمنهج ─────────────────────────────────

create table public.programs (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,60}$'),
  name        text not null check (char_length(btrim(name)) between 1 and 120),
  age_band    public.age_band not null,
  domains     public.content_domain[] not null check (cardinality(domains) >= 1),
  description text,
  is_active   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- المنهج: جلسات مرتّبة. position يبدأ من 1 بلا فجوات.
create table public.program_sessions (
  id                uuid primary key default gen_random_uuid(),
  program_id        uuid not null references public.programs (id) on delete cascade,
  position          integer not null check (position >= 1),
  domain            public.content_domain not null,
  title             text not null check (char_length(btrim(title)) between 1 and 200),
  main_goal         text not null,
  sub_goals         jsonb not null default '[]'::jsonb,
  core_activity     text,
  applied_challenge text,
  status            text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by       uuid references public.user_profiles (id) on delete set null,
  approved_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (program_id, position),
  check (status <> 'approved' or approved_at is not null)
);

-- الخطة: عدد الجلسات والمدة والسعر الإجمالي. السعر من القاعدة لا من الكود (AI-BRIEF 5).
create table public.program_plans (
  id               uuid primary key default gen_random_uuid(),
  program_id       uuid not null references public.programs (id) on delete cascade,
  name             text not null check (char_length(btrim(name)) between 1 and 80),
  sessions_count   integer not null check (sessions_count between 1 and 200),
  duration_months  integer not null check (duration_months between 1 and 36),
  price_total      numeric(10, 2) not null check (price_total >= 0),
  is_active        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (program_id, sessions_count)
);

-- ── ٥) التسجيلات ──────────────────────────────────────────────

create table public.enrollments (
  id                      uuid primary key default gen_random_uuid(),
  guardian_id             uuid not null references public.user_profiles (id) on delete restrict,
  child_id                uuid not null references public.child_profiles (id) on delete restrict,
  plan_id                 uuid not null references public.program_plans (id) on delete restrict,
  status                  public.enrollment_status not null default 'pending_payment',
  amount                  numeric(10, 2) not null default 0,
  discount_amount         numeric(10, 2) not null default 0 check (discount_amount >= 0),
  payment_method          text check (payment_method is null or payment_method in ('instapay', 'vodafone_cash')),
  payment_reference       text not null unique
                          default ('RAED-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))),
  -- مسار الإيصال في التخزين الخاص (لا رابط عام).
  receipt_path            text,
  -- موعد أسبوعي مفضّل: {"day":1..7 (ISO), "time":"17:00"} بتوقيت القاهرة
  preferred_slot          jsonb,
  preferred_instructor_id uuid references public.instructors (id) on delete set null,
  instructor_id           uuid references public.instructors (id) on delete set null,
  recording_consent_at    timestamptz,
  started_at              timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

create index enrollments_guardian_idx on public.enrollments (guardian_id);
create index enrollments_child_idx on public.enrollments (child_id);
create index enrollments_instructor_idx on public.enrollments (instructor_id);

-- طفل واحد = تسجيل واحد جارٍ في الخطة نفسها (لا ازدواج).
create unique index enrollments_one_open_per_child_plan
  on public.enrollments (child_id, plan_id)
  where status in ('pending_payment', 'awaiting_verification', 'active', 'paused');

-- ── ٦) الجلسات وتقاريرها ──────────────────────────────────────

create table public.sessions (
  id                 uuid primary key default gen_random_uuid(),
  enrollment_id      uuid not null references public.enrollments (id) on delete cascade,
  -- ترتيب الجلسة في خطة الطفل = ترتيبها في المنهج (لا يتغير بالتأجيل)
  position           integer not null check (position >= 1),
  program_session_id uuid references public.program_sessions (id) on delete set null,
  instructor_id      uuid references public.instructors (id) on delete set null,
  scheduled_at       timestamptz,
  status             public.session_status not null default 'unscheduled',
  room_name          text,
  room_url           text,
  meeting_url        text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (enrollment_id, position),
  check (scheduled_at is not null or status in ('unscheduled', 'cancelled'))
);

create index sessions_enrollment_idx on public.sessions (enrollment_id);
create index sessions_instructor_time_idx on public.sessions (instructor_id, scheduled_at);
create index sessions_scheduled_idx on public.sessions (scheduled_at) where status in ('pending', 'scheduled', 'confirmed');

create table public.session_reports (
  id                  uuid primary key default gen_random_uuid(),
  session_id          uuid not null unique references public.sessions (id) on delete cascade,
  instructor_id       uuid not null references public.instructors (id) on delete restrict,
  attendance          text not null check (attendance in ('present', 'absent')),
  objectives_met      text check (objectives_met is null or objectives_met in ('not_met', 'partial', 'met')),
  participation       smallint check (participation is null or participation between 1 and 5),
  summary             text check (summary is null or char_length(summary) <= 4000),
  home_recommendation text check (home_recommendation is null or char_length(home_recommendation) <= 2000),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- حاضر ⇒ تقييم المشاركة والإنجاز مطلوبان
  check (attendance = 'absent' or (objectives_met is not null and participation is not null))
);

-- ── ٧) دوال مساعدة (security definer لتفادي تكرار RLS) ──────────

create or replace function public.my_instructor_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from public.instructors where user_id = auth.uid() limit 1
$$;

-- أطفال المستخدم الحالي: ولي الأمر لأبنائه، والطالب لحسابه.
create or replace function public.my_child_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(id), '{}')
  from public.child_profiles
  where guardian_id = auth.uid() or account_profile_id = auth.uid()
$$;

create or replace function public.my_enrollment_ids()
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(e.id), '{}')
  from public.enrollments e
  where e.guardian_id = auth.uid()
     or e.child_id = any (public.my_child_ids())
$$;

-- المدرب يرى بيانات طفل فقط إن كان له جلسة معه.
create or replace function public.instructor_can_see_child(p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.enrollments e
    where e.child_id = p_child
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;

create or replace function public.instructor_can_see_enrollment(p_enrollment uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.enrollments e
    where e.id = p_enrollment
      and public.my_instructor_id() is not null
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;

-- هل المدرب معتمَد لكل مجالات البرنامج في فئته العمرية؟
create or replace function public.instructor_accredited_for_plan(p_instructor uuid, p_plan uuid)
returns boolean language sql stable security definer set search_path = public as $$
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

-- ── ٨) مُشغِّلات ──────────────────────────────────────────────

-- الخطة: لا تُفعَّل إلا إن اكتمل المنهج المعتمد لعدد جلساتها.
create or replace function public.program_plans_guard()
returns trigger language plpgsql security definer set search_path = public as $$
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

create trigger program_plans_guard_trg
  before insert or update on public.program_plans
  for each row execute function public.program_plans_guard();

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger programs_touch before update on public.programs
  for each row execute function public.touch_updated_at();
create trigger program_sessions_touch before update on public.program_sessions
  for each row execute function public.touch_updated_at();
create trigger instructors_touch before update on public.instructors
  for each row execute function public.touch_updated_at();
create trigger sessions_touch before update on public.sessions
  for each row execute function public.touch_updated_at();
create trigger session_reports_touch before update on public.session_reports
  for each row execute function public.touch_updated_at();

-- التسجيل (إدخال): المبلغ من الخطة، والحالة pending_payment، والتحقق من الطفل والعمر.
create or replace function public.enrollments_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c record;
  plan record;
  prog record;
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
  end if;

  -- ⚠️ المبلغ يُحسب هنا دائمًا. لا يُقبل أي مبلغ من العميل.
  new.amount := greatest(plan.price_total - new.discount_amount, 0);
  return new;
end;
$$;

create trigger enrollments_before_insert_trg
  before insert on public.enrollments
  for each row execute function public.enrollments_before_insert();

-- التسجيل (تعديل): ولي الأمر يرفع الإيصال فقط؛ التأكيد والتعيين للإداري المخوَّل.
create or replace function public.enrollments_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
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
     or new.payment_reference is distinct from old.payment_reference then
    raise exception 'لا يمكن تعديل الولي أو الطفل أو الخطة أو المبلغ' using errcode = '42501';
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

create trigger enrollments_before_update_trg
  before update on public.enrollments
  for each row execute function public.enrollments_before_update();

-- تعيين المدرب: يجب أن يكون نشطًا ومعتمدًا لمجالات البرنامج وفئته.
create or replace function public.enrollments_check_instructor()
returns trigger language plpgsql security definer set search_path = public as $$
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

create trigger enrollments_check_instructor_trg
  before insert or update on public.enrollments
  for each row execute function public.enrollments_check_instructor();

-- ── ٩) توليد الجلسات ──────────────────────────────────────────
-- يُنفَّذ عند أول تفعيل. آمن للتكرار (لا يولّد مرتين). الموعد الأسبوعي بتوقيت القاهرة
-- وبحساب محلي لكل جلسة، فيتبع التوقيت الصيفي تلقائيًا.

create or replace function public.generate_enrollment_sessions(p_enrollment uuid)
returns integer language plpgsql security definer set search_path = public as $$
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
$$;

-- عند التفعيل لأول مرة تُولَّد الجلسات.
create or replace function public.enrollments_after_activate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    perform public.generate_enrollment_sessions(new.id);
  end if;
  return new;
end;
$$;

create trigger enrollments_after_activate_trg
  after update on public.enrollments
  for each row execute function public.enrollments_after_activate();

-- لا يُستدعى من العميل مباشرة.
revoke execute on function public.generate_enrollment_sessions(uuid) from public, anon, authenticated;

-- ── ١٠) تسليم تقرير الجلسة ────────────────────────────────────
-- المدرب (صاحب الجلسة) فقط، وبعد موعدها. يغلق الجلسة: حاضر ⇒ completed، غائب ⇒ missed_student.

create or replace function public.submit_session_report(
  p_session uuid,
  p_attendance text,
  p_objectives_met text default null,
  p_participation smallint default null,
  p_summary text default null,
  p_home_recommendation text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  me uuid := public.my_instructor_id();
  report_id uuid;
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

  insert into public.session_reports
    (session_id, instructor_id, attendance, objectives_met, participation, summary, home_recommendation)
  values
    (p_session, me, p_attendance,
     case when p_attendance = 'present' then p_objectives_met end,
     case when p_attendance = 'present' then p_participation end,
     p_summary, p_home_recommendation)
  on conflict (session_id) do update set
    attendance = excluded.attendance,
    objectives_met = excluded.objectives_met,
    participation = excluded.participation,
    summary = excluded.summary,
    home_recommendation = excluded.home_recommendation
  returning id into report_id;

  update public.sessions
     set status = (case when p_attendance = 'present' then 'completed' else 'missed_student' end)::public.session_status
   where id = p_session;

  return report_id;
end;
$$;

revoke execute on function public.submit_session_report(uuid, text, text, smallint, text, text) from public, anon;
grant execute on function public.submit_session_report(uuid, text, text, smallint, text, text) to authenticated;

-- ── ١١) RLS ───────────────────────────────────────────────────

alter table public.instructors            enable row level security;
alter table public.trainer_accreditations enable row level security;
alter table public.programs               enable row level security;
alter table public.program_sessions       enable row level security;
alter table public.program_plans          enable row level security;
alter table public.enrollments            enable row level security;
alter table public.sessions               enable row level security;
alter table public.session_reports        enable row level security;

-- المدربون النشطون يظهرون للزوار (صفحة المدربين)؛ المدرب يرى نفسه؛ الإداري يرى الكل.
create policy instructors_select_active on public.instructors
  for select to anon, authenticated using (status = 'active');
create policy instructors_select_own on public.instructors
  for select to authenticated using (user_id = auth.uid());
create policy instructors_select_admin on public.instructors
  for select to authenticated using (public.is_admin());
create policy instructors_update_own on public.instructors
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy instructors_write_admin on public.instructors
  for all to authenticated
  using (public.has_permission('canManageInstructors'))
  with check (public.has_permission('canManageInstructors'));

-- المدرب لا يغيّر حالته ولا جدوله المعتمد: يُحرس بمُشغِّل.
create or replace function public.instructors_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_permission('canManageInstructors') then
    if new.status is distinct from old.status or new.user_id is distinct from old.user_id then
      raise exception 'حالة المدرب تُعدَّل من الإدارة فقط' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger instructors_guard_trg
  before update on public.instructors
  for each row execute function public.instructors_guard();

-- الاعتمادات: المدرب يقرأ اعتماداته؛ الإدارة تكتب. وتصبح approved بتوقيع معتمِد.
create policy accreditations_select_own on public.trainer_accreditations
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy accreditations_select_admin on public.trainer_accreditations
  for select to authenticated using (public.is_admin());
create policy accreditations_write on public.trainer_accreditations
  for all to authenticated
  using (public.has_permission('canManageInstructors'))
  with check (public.has_permission('canManageInstructors'));

-- البرامج والخطط: النشطة عامة (صفحة الأسعار)؛ الإدارة تكتب.
create policy programs_select_public on public.programs
  for select to anon, authenticated using (is_active);
create policy programs_select_admin on public.programs
  for select to authenticated using (public.is_admin());
create policy programs_write on public.programs
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

create policy plans_select_public on public.program_plans
  for select to anon, authenticated using (
    is_active and exists (select 1 from public.programs p where p.id = program_id and p.is_active)
  );
create policy plans_select_admin on public.program_plans
  for select to authenticated using (public.is_admin());
create policy plans_write on public.program_plans
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

-- المنهج: للإدارة والمدربين فقط (ملكية فكرية).
create policy program_sessions_select_staff on public.program_sessions
  for select to authenticated using (public.is_admin() or public.my_instructor_id() is not null);
create policy program_sessions_write on public.program_sessions
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

-- التسجيلات
create policy enrollments_select_guardian on public.enrollments
  for select to authenticated using (guardian_id = auth.uid());
create policy enrollments_select_student on public.enrollments
  for select to authenticated using (child_id = any (public.my_child_ids()));
create policy enrollments_select_instructor on public.enrollments
  for select to authenticated using (public.instructor_can_see_enrollment(id));
create policy enrollments_select_admin on public.enrollments
  for select to authenticated using (public.is_admin());
create policy enrollments_insert on public.enrollments
  for insert to authenticated
  with check (guardian_id = auth.uid() or public.has_permission('canManageEnrollments'));
create policy enrollments_update_guardian on public.enrollments
  for update to authenticated
  using (guardian_id = auth.uid()) with check (guardian_id = auth.uid());
create policy enrollments_update_admin on public.enrollments
  for update to authenticated
  using (public.has_permission('canConfirmPayments') or public.has_permission('canManageEnrollments'))
  with check (public.has_permission('canConfirmPayments') or public.has_permission('canManageEnrollments'));
-- لا DELETE: الإلغاء حالة.

-- الجلسات: قراءة للأطراف؛ الكتابة من الإدارة أو عبر دالة التقرير.
create policy sessions_select_party on public.sessions
  for select to authenticated using (
    enrollment_id = any (public.my_enrollment_ids())
    or instructor_id = public.my_instructor_id()
    or public.is_admin()
  );
create policy sessions_write_admin on public.sessions
  for all to authenticated
  using (public.has_permission('canManageEnrollments'))
  with check (public.has_permission('canManageEnrollments'));

-- التقارير: الأطراف تقرأ؛ لا كتابة مباشرة (submit_session_report فقط).
create policy session_reports_select on public.session_reports
  for select to authenticated using (
    instructor_id = public.my_instructor_id()
    or public.is_admin()
    or exists (select 1 from public.sessions s
               where s.id = session_id and s.enrollment_id = any (public.my_enrollment_ids()))
  );

-- المدرب يرى أطفال جلساته (الاسم وتاريخ الميلاد لتكييف الجلسة) — وصلاحية إضافية على child_profiles.
create policy child_profiles_select_instructor on public.child_profiles
  for select to authenticated using (public.instructor_can_see_child(id));
