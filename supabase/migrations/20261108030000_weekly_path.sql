-- ═══════════════════════════════════════════════════════════════
-- مسار الأسبوع: أنشطة ما بين الجلسات بقواعد ثابتة (المرحلة 1 من خطة محرك الإثراء)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: بدل «تحدٍّ كل يوم» يصير لكل جلسة أسبوعية مسار قصير ثابت الشكل، بلا أي ذكاء توليدي وبلا اعتماد على أداء الطفل:
--   يوم الجلسة: راحة من الأنشطة · يوم 1 و2 و4: تحدٍّ من الجلسة · يوم 3: مهمة تطبيق (من applied_challenge في المنهج نفسه)
--   يوم 5: مراجعة (تحدٍّ لم يُسنَد من جلسة سابقة) · يوم 6: تمهيد للجلسة القادمة (عنوانها) · يوم 7: تحدٍّ احتياطي · بعدها لا شيء.
-- الأساس: الفئة العمرية + محاور البرنامج + موضع المنهج + سجل الإسناد + موعد الجلسة فقط (قرارات 8 نوفمبر، ردّ المحامي).
-- يُفتح بمفتاح engagement.weekly_path (مغلق افتراضيًا) في features.flags؛ المغلق = السلوك السابق كما هو.
-- يضيف: daily_activities (نشاط اليوم)، engagement_items (نصوص بديلة اختيارية للمهمة/التمهيد)، guide_phrases (عبارات المرشد الثابتة)،
--   قواعد نقاط (مهمة 15، مراجعة 8، تمهيد 5، تحقيق الهدف الأسبوعي 20)، 6 أنواع قواعد شارات، جواز رائد (أختام ومستويات)،
--   إعداد engagement.config (الهدف الأسبوعي، مهلة الإجابة بالأيام، المستويات) وضبطه من اللوحة.
-- الرجوع: drop table public.daily_activities, public.engagement_items, public.guide_phrases cascade؛
--   drop function public.assign_daily_activity(uuid, date), public.complete_daily_activity(uuid), public.after_activity_done(uuid, date),
--   public.child_passport(uuid), public.engagement_config(), public.engagement_open(), public.admin_set_engagement_config(jsonb),
--   public.admin_set_points_rule(text, integer, boolean), public.pick_challenge_item(uuid, public.age_band, public.content_domain[], uuid, integer, boolean)؛
--   وأعد تعريف assign_daily_challenges وsubmit_challenge_answer وevaluate_badges من 20261103030000.
-- التحقق: supabase/tests/weekly_path.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) أنواع قواعد الشارات وأنواع مصادر النقاط ───────────────────
do $$
declare c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'public.badges'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%challenges_completed%'
  loop
    execute format('alter table public.badges drop constraint %I', c.conname);
  end loop;
  for c in select conname from pg_constraint
            where conrelid = 'public.points_ledger'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%session_feedback%'
  loop
    execute format('alter table public.points_ledger drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.badges add constraint badges_rule_type_check check (
  rule ->> 'type' in (
    'challenges_completed', 'correct_streak', 'domain_challenges',
    'weekly_goal_streak', 'sessions_attended', 'feedback_given',
    'domain_sessions_completed', 'missions_done', 'reviews_done'
  )
);
alter table public.points_ledger add constraint points_ledger_source_type_check check (
  source_type in ('daily_challenge', 'session_completed', 'session_feedback', 'badge', 'manual',
                  'mission_done', 'preview_done', 'weekly_goal_met')
);

insert into public.points_rules (key, points, description) values
  ('mission_done',    15, 'إتمام مهمة التطبيق'),
  ('review_done',      8, 'إتمام مراجعة'),
  ('preview_done',     5, 'إتمام التمهيد للجلسة القادمة'),
  ('weekly_goal_met', 20, 'تحقيق الهدف الأسبوعي')
on conflict (key) do nothing;

-- ── ٢) الجداول ────────────────────────────────────────────────
-- نص بديل اختياري (مكتوب بيد الفريق) لمهمة جلسة أو تمهيدها؛ عند غيابه يُستعمل نص المنهج نفسه.
create table public.engagement_items (
  id                 uuid primary key default gen_random_uuid(),
  kind               text not null check (kind in ('mission', 'preview')),
  program_session_id uuid not null references public.program_sessions (id) on delete cascade,
  body               text not null check (char_length(btrim(body)) between 3 and 600),
  status             text not null default 'draft' check (status in ('draft', 'published')),
  created_by         uuid references public.user_profiles (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (kind, program_session_id)
);
create trigger engagement_items_touch before update on public.engagement_items
  for each row execute function public.touch_updated_at();

-- عبارات المرشد: ثابتة مكتوبة مسبقًا، يختار التطبيق بينها بقاعدة (لا توليد).
create table public.guide_phrases (
  id         uuid primary key default gen_random_uuid(),
  context    text not null check (context in ('welcome', 'done', 'goal_met', 'session_day', 'rest')),
  body       text not null check (char_length(btrim(body)) between 3 and 200),
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

-- نشاط اليوم لكل طفل (واحد في اليوم). التحدي/المراجعة يرتبطان بإسناد في challenge_assignments.
create table public.daily_activities (
  id                      uuid primary key default gen_random_uuid(),
  child_id                uuid not null references public.child_profiles (id) on delete cascade,
  enrollment_id           uuid not null references public.enrollments (id) on delete cascade,
  assigned_for            date not null,
  slot                    text not null check (slot in ('challenge', 'review', 'mission', 'preview')),
  program_session_id      uuid references public.program_sessions (id) on delete set null,
  challenge_assignment_id uuid references public.challenge_assignments (id) on delete cascade,
  title                   text not null,
  body                    text,
  status                  text not null default 'pending' check (status in ('pending', 'done')),
  completed_at            timestamptz,
  created_at              timestamptz not null default now(),
  unique (child_id, assigned_for),
  check ((slot in ('challenge', 'review')) = (challenge_assignment_id is not null)),
  check (status = 'pending' or completed_at is not null)
);
create index daily_activities_enrollment_idx on public.daily_activities (enrollment_id);
create index daily_activities_child_idx on public.daily_activities (child_id, assigned_for desc);
create unique index daily_activities_assignment_uidx on public.daily_activities (challenge_assignment_id)
  where challenge_assignment_id is not null;

alter table public.engagement_items enable row level security;
alter table public.guide_phrases    enable row level security;
alter table public.daily_activities enable row level security;

create policy engagement_items_select on public.engagement_items
  for select to authenticated using (public.has_permission('canManageContent') or public.is_admin());
create policy engagement_items_write on public.engagement_items
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

create policy guide_phrases_select on public.guide_phrases
  for select to authenticated using (is_active or public.has_permission('canManageContent') or public.is_admin());
create policy guide_phrases_write on public.guide_phrases
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

create policy daily_activities_select_party on public.daily_activities
  for select to authenticated using (
    child_id = any (public.my_child_ids())
    or public.instructor_can_see_enrollment(enrollment_id)
    or public.is_admin()
  );

insert into public.guide_phrases (context, body) values
  ('welcome',     'أهلًا بك في رحلتك مع رائد.'),
  ('welcome',     'مرحبًا من جديد، لنكمل الرحلة معًا.'),
  ('done',        'أحسنت! خطوة صغيرة اليوم تصنع فرقًا كبيرًا مع الوقت.'),
  ('done',        'عمل رائع، استمر بهذه الروح.'),
  ('done',        'فخورون بإنجازك اليوم.'),
  ('goal_met',    'حققت هدف هذا الأسبوع! استمتع بإنجازك.'),
  ('goal_met',    'أسبوع مميز، وأنت ماضٍ في طريقك بثبات.'),
  ('session_day', 'اليوم جلستك مع مدربك. استمتع بها واسأل عمّا يخطر ببالك.'),
  ('session_day', 'جلسة اليوم فرصة جديدة لتتعلم شيئًا جميلًا.'),
  ('rest',        'لا نشاط جديد اليوم. استرح، وتأمّل فيما تعلمته.'),
  ('rest',        'يوم هادئ بلا نشاط، وغدًا نكمل الرحلة.');

-- ── ٣) الإعداد والمفتاح ───────────────────────────────────────
create or replace function public.engagement_open()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select value -> 'engagement.weekly_path' = 'true'::jsonb from public.site_settings where key = 'features.flags'), false)
$$;

-- إعدادات المسار: الهدف الأسبوعي، مهلة الإجابة (أيام)، والمستويات بنسبة اكتمال الخطة.
create or replace function public.engagement_config()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  stored jsonb := (select value from public.site_settings where key = 'engagement.config');
  goal integer := 4;
  win integer := 3;
  lv jsonb := '[{"name":"مستكشف","minPercent":0},{"name":"منطلق","minPercent":10},{"name":"صاعد","minPercent":25},{"name":"مبادر","minPercent":45},{"name":"قائد صغير","minPercent":70},{"name":"رائد","minPercent":100}]'::jsonb;
begin
  if stored is not null and jsonb_typeof(stored) = 'object' then
    if jsonb_typeof(stored -> 'weeklyGoal') = 'number' and (stored ->> 'weeklyGoal')::numeric between 1 and 6 then
      goal := (stored ->> 'weeklyGoal')::numeric::integer;
    end if;
    if jsonb_typeof(stored -> 'windowDays') = 'number' and (stored ->> 'windowDays')::numeric between 1 and 7 then
      win := (stored ->> 'windowDays')::numeric::integer;
    end if;
    if jsonb_typeof(stored -> 'levels') = 'array' and jsonb_array_length(stored -> 'levels') between 2 and 10 then
      lv := stored -> 'levels';
    end if;
  end if;
  return jsonb_build_object('weeklyGoal', goal, 'windowDays', win, 'levels', lv);
end;
$$;

create or replace function public.admin_set_engagement_config(p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  goal numeric;
  win numeric;
  lv jsonb;
  prev numeric := -1;
  e jsonb;
  pct numeric;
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
          jsonb_build_object('weeklyGoal', goal::integer, 'windowDays', win::integer,
            'levels', (select jsonb_agg(jsonb_build_object('name', btrim(x ->> 'name'), 'minPercent', (x ->> 'minPercent')::numeric::integer) order by ord)
                         from jsonb_array_elements(lv) with ordinality t(x, ord))),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'engagement.config', jsonb_build_object('key', 'engagement.config'));
end;
$$;

create or replace function public.admin_set_points_rule(p_key text, p_points integer, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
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

-- ── ٤) اختيار التحدي ──────────────────────────────────────────
-- مراجعة: تحدٍّ لم يُسنَد من جلسة سابقة (الأقرب أولًا) ثم يرجع للترتيب العادي.
-- عادي: تحدي الجلسة الحالية ← الماضي الأقرب ← غير المرتبط ← القادم الأقرب (كما في assign_daily_challenge).
create or replace function public.pick_challenge_item(
  p_child uuid, p_band public.age_band, p_domains public.content_domain[],
  p_cur_ps uuid, p_cur_pos integer, p_review boolean
) returns uuid language plpgsql stable security definer set search_path = public as $$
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

-- ── ٥) الإسناد اليومي بالمسار الأسبوعي ────────────────────────
create or replace function public.assign_daily_activity(p_enrollment uuid, p_date date)
returns uuid language plpgsql security definer set search_path = public as $$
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

-- نقطة دخول المهمة اليومية: المسار الأسبوعي إن فُتح المفتاح، وإلا الإسناد السابق.
create or replace function public.assign_daily_challenges(p_date date default public.cairo_today())
returns integer language plpgsql security definer set search_path = public as $$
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

-- ── ٦) الإتمام والهدف الأسبوعي والشارات ───────────────────────
-- بعد أي نشاط مكتمل: الهدف الأسبوعي (مرة لكل أسبوع) ثم الشارات. تعيد true إن تحقق الهدف الآن.
create or replace function public.after_activity_done(p_child uuid, p_date date)
returns boolean language plpgsql security definer set search_path = public as $$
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

create or replace function public.complete_daily_activity(p_activity uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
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

-- إجابة التحدي (نسخة موسَّعة): مهلة قابلة للضبط، نقاط المراجعة بقاعدتها، وربط النشاط اليومي.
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

revoke execute on function public.submit_challenge_answer(uuid, jsonb, integer) from public, anon;
grant execute on function public.submit_challenge_answer(uuid, jsonb, integer) to authenticated;

-- تقييم الشارات (نسخة موسَّعة بأنواع القواعد الستة الجديدة).
create or replace function public.evaluate_badges(p_child uuid)
returns integer language plpgsql security definer set search_path = public as $$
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

-- شارات المسار (تُضبط وتُوقَف من /admin/badges).
insert into public.badges (code, name, description, rule) values
  ('weekly_goal_2',  'ثابت الخطى',      'حققت هدف الأسبوع مرتين متتاليتين',  '{"type":"weekly_goal_streak","count":2}'),
  ('weekly_goal_4',  'مثابر الأسابيع',  'حققت هدف الأسبوع أربع مرات متتالية', '{"type":"weekly_goal_streak","count":4}'),
  ('weekly_goal_8',  'عزيمة لا تنكسر',  'حققت هدف الأسبوع ثماني مرات متتالية', '{"type":"weekly_goal_streak","count":8}'),
  ('attended_3',     'بداية موفقة',     'حضرت ثلاث جلسات',                  '{"type":"sessions_attended","count":3}'),
  ('attended_10',    'حاضر دائمًا',      'حضرت عشر جلسات',                   '{"type":"sessions_attended","count":10}'),
  ('attended_25',    'مواظب',           'حضرت خمسًا وعشرين جلسة',            '{"type":"sessions_attended","count":25}'),
  ('missions_3',     'مُطبِّق',          'أتممت ثلاث مهام تطبيق',             '{"type":"missions_done","count":3}'),
  ('missions_10',    'بطل العادات',      'أتممت عشر مهام تطبيق',              '{"type":"missions_done","count":10}'),
  ('reviews_5',      'صاحب الذاكرة',     'أتممت خمس مراجعات',                '{"type":"reviews_done","count":5}'),
  ('feedback_5',     'صوتك يهمنا',       'قيّمت خمس جلسات',                  '{"type":"feedback_given","count":5}')
on conflict (code) do nothing;

-- ── ٧) جواز رائد: أختام ومستويات ──────────────────────────────
-- ختم الجلسة = جلسة حضرها الطفل + نشاط واحد على الأقل أتمّه من أسبوعها. المستوى بنسبة الأختام من جلسات الخطة.
create or replace function public.child_passport(p_child uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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

-- ── ٨) الصلاحيات ──────────────────────────────────────────────
revoke execute on function public.assign_daily_activity(uuid, date) from public, anon, authenticated;
revoke execute on function public.assign_daily_challenges(date) from public, anon, authenticated;
revoke execute on function public.after_activity_done(uuid, date) from public, anon, authenticated;
revoke execute on function public.evaluate_badges(uuid) from public, anon, authenticated;
revoke execute on function public.pick_challenge_item(uuid, public.age_band, public.content_domain[], uuid, integer, boolean) from public, anon, authenticated;
revoke execute on function public.engagement_open() from public, anon;
revoke execute on function public.engagement_config() from public, anon;
revoke execute on function public.complete_daily_activity(uuid) from public, anon;
revoke execute on function public.child_passport(uuid) from public, anon;
revoke execute on function public.admin_set_engagement_config(jsonb) from public, anon;
revoke execute on function public.admin_set_points_rule(text, integer, boolean) from public, anon;
grant execute on function public.engagement_config() to authenticated;
grant execute on function public.complete_daily_activity(uuid) to authenticated;
grant execute on function public.child_passport(uuid) to authenticated;
grant execute on function public.admin_set_engagement_config(jsonb) to authenticated;
grant execute on function public.admin_set_points_rule(text, integer, boolean) to authenticated;
