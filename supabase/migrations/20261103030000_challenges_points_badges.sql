-- ═══════════════════════════════════════════════════════════════
-- التحديات اليومية والنقاط والشارات
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: بنك التحديات، إسناد تحدٍّ يومي لكل طفل، تصحيح الإجابة ومنح النقاط
-- والشارات — كل ذلك في الخادم (ADR 0005).
--
-- القواعد:
--   • الإجابة الصحيحة في جدول منفصل (challenge_answer_keys) لا يقرؤه الطفل ولا ولي
--     الأمر. لا تصل إلى المتصفح إلا **بعد** أن يجيب الطفل، من رد دالة submit_challenge_answer.
--   • النقاط سجل لا يُعدَّل (points_ledger) يُكتب من الدوال فقط. الرصيد يُحسب منه.
--   • تحدٍّ واحد لكل طفل في اليوم (بتوقيت القاهرة). تحدٍّ يُجاب عنه مرة واحدة فقط.
--   • لا نقاط سالبة ولا تقييم سلبي للطفل (AI-BRIEF 3 / standards §11). النقاط على الإتمام.
--   • قيم النقاط في points_rules (إعدادات) لا في الكود.
--   • لا تُنشر مادة (published) إلا بمفتاح إجابة صالح ومراجعة معتمدة.
--
-- الترتيب: بعد 20261103020000_programs_enrollments_sessions.
-- الشارات: الجدول فارغ؛ تعريف الشارات قرار محتوى (يُضاف من لوحة الإدارة أو seed).
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الأنواع ─────────────────────────────────────────────────

create type public.challenge_type as enum (
  'mcq',          -- اختيار من متعدد
  'true_false',   -- صح أو خطأ
  'situation',    -- ماذا تفعل لو؟
  'sequence',     -- ترتيب خطوات
  'fill_blank',   -- أكمل الجملة
  'emotion_image' -- تحديد المشاعر من الصور
);
create type public.challenge_status as enum ('draft', 'reviewed', 'published');
create type public.assignment_status as enum ('pending', 'answered', 'expired');

-- يوم القاهرة الحالي (مصدر واحد لحساب «اليوم»).
create or replace function public.cairo_today()
returns date language sql stable as $$
  select (now() at time zone 'Africa/Cairo')::date
$$;

-- ── ٢) بنك التحديات ───────────────────────────────────────────

create table public.challenge_items (
  id                 uuid primary key default gen_random_uuid(),
  domain             public.content_domain not null,
  age_band           public.age_band not null,
  -- ربط اختياري بجلسة المنهج (الهدف الذي يعززه التحدي)
  program_session_id uuid references public.program_sessions (id) on delete set null,
  type               public.challenge_type not null,
  difficulty         smallint not null default 1 check (difficulty between 1 and 3),
  prompt             text not null check (char_length(btrim(prompt)) between 1 and 1000),
  -- [{"id":"a","text":"..."}]  (وللصور: "image_path" اختياري)
  options            jsonb not null default '[]'::jsonb,
  status             public.challenge_status not null default 'draft',
  created_by         uuid references public.user_profiles (id) on delete set null,
  reviewed_by        uuid references public.user_profiles (id) on delete set null,
  reviewed_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  check (jsonb_typeof(options) = 'array'),
  check (status = 'draft' or (reviewed_by is not null and reviewed_at is not null))
);

create index challenge_items_pick_idx
  on public.challenge_items (age_band, domain, status, program_session_id);

-- مفاتيح الإجابة: جدول منفصل مغلق على الأطفال والأولياء.
--   choice-based: {"choice":"a"}    sequence: {"order":["b","a","c"]}
create table public.challenge_answer_keys (
  item_id     uuid primary key references public.challenge_items (id) on delete cascade,
  correct     jsonb not null,
  explanation text check (explanation is null or char_length(explanation) <= 1000)
);

-- ── ٣) الإسناد اليومي ─────────────────────────────────────────

create table public.challenge_assignments (
  id             uuid primary key default gen_random_uuid(),
  child_id       uuid not null references public.child_profiles (id) on delete cascade,
  enrollment_id  uuid not null references public.enrollments (id) on delete cascade,
  item_id        uuid not null references public.challenge_items (id) on delete restrict,
  assigned_for   date not null,
  status         public.assignment_status not null default 'pending',
  answered_at    timestamptz,
  response       jsonb,
  is_correct     boolean,
  time_ms        integer check (time_ms is null or time_ms between 0 and 3600000),
  points_awarded integer not null default 0 check (points_awarded >= 0),
  created_at     timestamptz not null default now(),
  unique (child_id, assigned_for),
  check (status <> 'answered' or (answered_at is not null and response is not null))
);

create index challenge_assignments_enrollment_idx on public.challenge_assignments (enrollment_id);
create index challenge_assignments_child_answered_idx
  on public.challenge_assignments (child_id, answered_at desc) where status = 'answered';

-- ── ٤) النقاط ─────────────────────────────────────────────────

-- قيم النقاط (إعدادات). المصدر: وثيقة «المنتج» (نظام النقاط). تُعدَّل من لوحة الإدارة.
create table public.points_rules (
  key         text primary key check (key ~ '^[a-z][a-z0-9_]{1,59}$'),
  points      integer not null check (points >= 0),
  is_active   boolean not null default true,
  description text,
  updated_at  timestamptz not null default now()
);

insert into public.points_rules (key, points, description) values
  ('daily_challenge',   10, 'إتمام التحدي اليومي'),
  ('session_completed', 20, 'إكمال الجلسة الأسبوعية'),
  ('session_feedback',   5, 'إكمال تقييم الجلسة');

-- السجل: إضافة فقط. تحدٍّ/جلسة واحدة لا تُمنح نقاطها مرتين (unique).
create table public.points_ledger (
  id          uuid primary key default gen_random_uuid(),
  child_id    uuid not null references public.child_profiles (id) on delete cascade,
  points      integer not null check (points > 0),
  source_type text not null check (source_type in ('daily_challenge', 'session_completed', 'session_feedback', 'badge', 'manual')),
  source_id   text not null,
  reason      text,
  created_at  timestamptz not null default now(),
  unique (child_id, source_type, source_id)
);

create index points_ledger_child_idx on public.points_ledger (child_id, created_at desc);

-- ── ٥) الشارات ────────────────────────────────────────────────
-- rule أنواع:
--   {"type":"challenges_completed","count":N}
--   {"type":"correct_streak","count":N}
--   {"type":"domain_challenges","domain":"psychological","count":N}

create table public.badges (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[a-z][a-z0-9_]{1,59}$'),
  name        text not null check (char_length(btrim(name)) between 1 and 80),
  description text,
  rule        jsonb not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  check (rule ->> 'type' in ('challenges_completed', 'correct_streak', 'domain_challenges')),
  check ((rule ->> 'count') ~ '^[1-9][0-9]{0,3}$')
);

create table public.child_badges (
  id         uuid primary key default gen_random_uuid(),
  child_id   uuid not null references public.child_profiles (id) on delete cascade,
  badge_id   uuid not null references public.badges (id) on delete cascade,
  awarded_at timestamptz not null default now(),
  unique (child_id, badge_id)
);

-- ── ٦) مُشغِّلات ──────────────────────────────────────────────

create trigger challenge_items_touch before update on public.challenge_items
  for each row execute function public.touch_updated_at();

-- النشر: يتطلب مفتاح إجابة صالحًا ومراجعة، وخيارات صالحة لنوع التحدي.
create or replace function public.challenge_items_guard()
returns trigger language plpgsql security definer set search_path = public as $$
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

create trigger challenge_items_guard_trg
  before insert or update on public.challenge_items
  for each row execute function public.challenge_items_guard();

-- السجل لا يُعدَّل ولا يُحذف إلا بسلسلة حذف الطفل (حذف البيانات بطلب ولي الأمر).
create or replace function public.points_ledger_immutable()
returns trigger language plpgsql as $$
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

create trigger points_ledger_immutable_trg
  before update or delete on public.points_ledger
  for each row execute function public.points_ledger_immutable();

-- ── ٧) دوال ───────────────────────────────────────────────────

-- هل المستخدم الحالي يجيب عن هذا الطفل؟ (ولي أمره أو حساب الطفل نفسه)
create or replace function public.can_answer_for_child(p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.child_profiles c
    where c.id = p_child and (c.guardian_id = auth.uid() or c.account_profile_id = auth.uid())
  )
$$;

-- رصيد النقاط (يخضع لـRLS: من لا يحق له رؤية السجل يرى صفرًا).
create or replace function public.child_points(p_child uuid)
returns integer language sql stable as $$
  select coalesce(sum(points), 0)::integer from public.points_ledger where child_id = p_child
$$;

-- منح نقاط (داخلي): آمن للتكرار بفضل unique.
create or replace function public.grant_points(p_child uuid, p_rule text, p_source_type text, p_source_id text, p_reason text default null)
returns integer language plpgsql security definer set search_path = public as $$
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

-- تقييم الشارات (داخلي): يمنح ما استحقه الطفل ولم يحصل عليه.
create or replace function public.evaluate_badges(p_child uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  b record;
  cnt integer;
  streak integer;
  awarded integer := 0;
begin
  for b in
    select * from public.badges bd
    where bd.is_active
      and not exists (select 1 from public.child_badges cb where cb.child_id = p_child and cb.badge_id = bd.id)
  loop
    cnt := 0;
    if b.rule ->> 'type' = 'challenges_completed' then
      select count(*) into cnt from public.challenge_assignments
       where child_id = p_child and status = 'answered';
    elsif b.rule ->> 'type' = 'domain_challenges' then
      select count(*) into cnt
        from public.challenge_assignments a join public.challenge_items i on i.id = a.item_id
       where a.child_id = p_child and a.status = 'answered' and i.domain::text = b.rule ->> 'domain';
    elsif b.rule ->> 'type' = 'correct_streak' then
      -- أطول سلسلة صحيحة متتالية (بترتيب وقت الإجابة)
      select coalesce(max(len), 0) into cnt from (
        select count(*) as len from (
          select is_correct,
                 row_number() over (order by answered_at) - row_number() over (partition by is_correct order by answered_at) as grp
            from public.challenge_assignments
           where child_id = p_child and status = 'answered'
        ) s where is_correct group by grp
      ) t;
    end if;

    if cnt >= (b.rule ->> 'count')::int then
      insert into public.child_badges (child_id, badge_id) values (p_child, b.id)
      on conflict (child_id, badge_id) do nothing;
      awarded := awarded + 1;
    end if;
  end loop;
  return awarded;
end;
$$;

-- إجابة الطفل عن التحدي. الخادم يصحّح ويمنح النقاط، ويكشف الإجابة الصحيحة بعد الإجابة فقط.
create or replace function public.submit_challenge_answer(
  p_assignment uuid,
  p_response jsonb,
  p_time_ms integer default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  a record;
  item record;
  k record;
  ids text[];
  ok boolean;
  pts integer;
  today date := public.cairo_today();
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
  -- اليوم أو أمس فقط (يسمح بالإجابة قبل النوم/صباح اليوم التالي)
  if a.assigned_for > today or a.assigned_for < today - 1 then
    raise exception 'انتهى وقت هذا التحدي' using errcode = '23514';
  end if;

  select * into item from public.challenge_items where id = a.item_id;
  select * into k from public.challenge_answer_keys where item_id = a.item_id;
  select array_agg(o ->> 'id') into ids from jsonb_array_elements(item.options) o;

  -- التحقق من شكل الإجابة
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

  -- النقاط على الإتمام لا على الصواب (لا تقييم سلبي للطفل)
  pts := public.grant_points(a.child_id, 'daily_challenge', 'daily_challenge', a.id::text, 'إتمام التحدي اليومي');
  update public.challenge_assignments set points_awarded = pts where id = a.id;

  perform public.evaluate_badges(a.child_id);

  return jsonb_build_object(
    'is_correct', ok,
    'points_awarded', pts,
    'total_points', (select coalesce(sum(points), 0) from public.points_ledger where child_id = a.child_id),
    'correct', k.correct,
    'explanation', k.explanation
  );
end;
$$;

revoke execute on function public.submit_challenge_answer(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_challenge_answer(uuid, jsonb, integer) to authenticated;

-- إسناد تحدٍّ لطفل في تاريخ محدد (داخلي: يُستدعى من مهمة يومية بصلاحية الخادم).
-- الاختيار: تحدٍّ منشور من نفس الفئة العمرية ومجالات البرنامج لم يُسنَد للطفل من قبل،
-- مفضّلًا المرتبط بجلسة المنهج الحالية، ثم الأسهل، ثم الأقدم (ترتيب ثابت قابل للتكرار).
create or replace function public.assign_daily_challenge(p_enrollment uuid, p_date date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e record;
  prog record;
  cur_ps uuid;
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

  select i.id into picked
    from public.challenge_items i
   where i.status = 'published'
     and i.age_band = prog.age_band
     and i.domain = any (prog.domains)
     and not exists (select 1 from public.challenge_assignments a where a.child_id = e.child_id and a.item_id = i.id)
   order by (i.program_session_id is not distinct from cur_ps) desc, i.difficulty, i.created_at, i.id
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

create or replace function public.assign_daily_challenges(p_date date default public.cairo_today())
returns integer language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  for r in select id from public.enrollments where status = 'active' loop
    if public.assign_daily_challenge(r.id, p_date) is not null then
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

revoke execute on function public.grant_points(uuid, text, text, text, text) from public, anon, authenticated;
revoke execute on function public.evaluate_badges(uuid) from public, anon, authenticated;
revoke execute on function public.assign_daily_challenge(uuid, date) from public, anon, authenticated;
revoke execute on function public.assign_daily_challenges(date) from public, anon, authenticated;

-- ── ٨) RLS ────────────────────────────────────────────────────

alter table public.challenge_items       enable row level security;
alter table public.challenge_answer_keys enable row level security;
alter table public.challenge_assignments enable row level security;
alter table public.points_rules          enable row level security;
alter table public.points_ledger         enable row level security;
alter table public.badges                enable row level security;
alter table public.child_badges          enable row level security;

-- البنك: إدارة المحتوى تقرأ وتكتب؛ المدربون يقرؤون المنشور؛ الطفل/الولي يقرآن ما أُسنِد إليهم فقط.
create policy challenge_items_select_content on public.challenge_items
  for select to authenticated using (public.has_permission('canManageContent') or public.is_admin());
create policy challenge_items_select_instructor on public.challenge_items
  for select to authenticated using (public.my_instructor_id() is not null and status = 'published');
create policy challenge_items_select_assigned on public.challenge_items
  for select to authenticated using (
    exists (select 1 from public.challenge_assignments a
            where a.item_id = challenge_items.id and a.child_id = any (public.my_child_ids()))
  );
create policy challenge_items_write on public.challenge_items
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

-- مفاتيح الإجابة: إدارة المحتوى فقط.
create policy answer_keys_all on public.challenge_answer_keys
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

-- الإسناد: الأطراف تقرأ؛ لا كتابة من العميل (الدوال فقط).
create policy assignments_select_party on public.challenge_assignments
  for select to authenticated using (
    child_id = any (public.my_child_ids())
    or public.instructor_can_see_enrollment(enrollment_id)
    or public.is_admin()
  );

-- قواعد النقاط: الإداريون يقرؤون، وصلاحية الإعدادات تكتب.
create policy points_rules_select on public.points_rules
  for select to authenticated using (public.is_admin());
create policy points_rules_write on public.points_rules
  for all to authenticated
  using (public.has_permission('canManageSettings'))
  with check (public.has_permission('canManageSettings'));

-- السجل: الأطراف تقرأ؛ لا كتابة من العميل.
create policy points_ledger_select_party on public.points_ledger
  for select to authenticated using (
    child_id = any (public.my_child_ids()) or public.is_admin()
    or exists (select 1 from public.enrollments e where e.child_id = points_ledger.child_id and public.instructor_can_see_enrollment(e.id))
  );

-- الشارات: التعريف يقرؤه أي مسجَّل؛ الكتابة لإدارة المحتوى؛ منح الشارة للأطفال من الخادم.
create policy badges_select on public.badges
  for select to authenticated using (is_active or public.is_admin());
create policy badges_write on public.badges
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));
create policy child_badges_select_party on public.child_badges
  for select to authenticated using (child_id = any (public.my_child_ids()) or public.is_admin());
