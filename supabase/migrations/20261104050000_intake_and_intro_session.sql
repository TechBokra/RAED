-- ═══════════════════════════════════════════════════════════════
-- التقييم التعريفي والجلسة التعريفية المجانية
-- ═══════════════════════════════════════════════════════════════
-- الغرض (قرارات MVP): استبيان ولي الأمر عن الطفل في المحاور الخمسة + جلسة تعريفية مجانية قصيرة مع مدرب
--   يسجّل فيها ملاحظاته الأولية. النتائج تُعرض على المدرب والإدارة كاقتراح فقط ولا تحدّد المسار تلقائيًا.
-- المحتوى (الأسئلة والمقاييس) في الكود بنسخة؛ القاعدة تخزّن الإجابات والتقدير فقط ولا تكرّر نصوص الأسئلة.
-- الخصوصية: ولي الأمر يكتب ويقرأ استبيانه؛ المدرب يقرأ استبيان الطفل المسند إليه (تسجيل أو جلسة تعريفية)؛
--   ملاحظات المدرب المهنية للمدرب والإدارة فقط (لا تظهر لولي الأمر خامًا).
-- الترتيب: بعد 20261104040000. الرجوع: drop function public.submit_coach_observation(uuid, jsonb, text, public.content_domain);
--   drop function public.admin_update_intro_session(uuid, text, uuid, timestamptz, text);
--   drop function public.request_intro_session(uuid, text); drop function public.submit_intake_assessment(uuid, text, jsonb, text, text, text);
--   drop function public.instructor_can_see_intake(uuid); drop table public.coach_observations, public.intro_sessions, public.intake_assessments.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) استبيان ولي الأمر ──────────────────────────────────────

create table public.intake_assessments (
  id          uuid primary key default gen_random_uuid(),
  child_id    uuid not null references public.child_profiles (id) on delete cascade,
  guardian_id uuid not null references public.user_profiles (id) on delete cascade,
  version     text not null check (char_length(btrim(version)) between 1 and 40),
  -- {"itemId": 1..4, ...}؛ التحقق من اكتمال البنود في الكود، والقاعدة تضمن الشكل والحجم.
  ratings     jsonb not null check (jsonb_typeof(ratings) = 'object' and pg_column_size(ratings) <= 8192),
  goals       text check (goals is null or char_length(goals) <= 1500),
  concerns    text check (concerns is null or char_length(concerns) <= 1500),
  strengths   text check (strengths is null or char_length(strengths) <= 1500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (child_id, version)
);

create index intake_assessments_guardian_idx on public.intake_assessments (guardian_id);

create trigger intake_assessments_touch before update on public.intake_assessments
  for each row execute function public.touch_updated_at();

-- ── ٢) الجلسة التعريفية المجانية ──────────────────────────────

create table public.intro_sessions (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.child_profiles (id) on delete cascade,
  guardian_id   uuid not null references public.user_profiles (id) on delete cascade,
  note          text check (note is null or char_length(note) <= 500),
  status        text not null default 'new' check (status in ('new', 'scheduled', 'completed', 'cancelled')),
  instructor_id uuid references public.instructors (id) on delete set null,
  scheduled_at  timestamptz,
  meeting_url   text check (meeting_url is null or (meeting_url ~ '^https://' and char_length(meeting_url) <= 500)),
  handled_by    uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (status not in ('scheduled', 'completed') or (instructor_id is not null and scheduled_at is not null))
);

create index intro_sessions_child_idx on public.intro_sessions (child_id);
create index intro_sessions_guardian_idx on public.intro_sessions (guardian_id);
create index intro_sessions_instructor_idx on public.intro_sessions (instructor_id) where instructor_id is not null;
create index intro_sessions_handled_by_idx on public.intro_sessions (handled_by) where handled_by is not null;
-- جلسة تعريفية مفتوحة واحدة لكل طفل.
create unique index intro_sessions_open_uq on public.intro_sessions (child_id) where status in ('new', 'scheduled');

create trigger intro_sessions_touch before update on public.intro_sessions
  for each row execute function public.touch_updated_at();

-- ── ٣) ملاحظات المدرب الأولية ────────────────────────────────

create table public.coach_observations (
  id               uuid primary key default gen_random_uuid(),
  intro_session_id uuid not null unique references public.intro_sessions (id) on delete cascade,
  child_id         uuid not null references public.child_profiles (id) on delete cascade,
  instructor_id    uuid not null references public.instructors (id) on delete restrict,
  version          text not null check (char_length(btrim(version)) between 1 and 40),
  ratings          jsonb not null check (jsonb_typeof(ratings) = 'object' and pg_column_size(ratings) <= 8192),
  summary          text not null check (char_length(btrim(summary)) between 1 and 3000),
  suggested_domain public.content_domain,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index coach_observations_child_idx on public.coach_observations (child_id);
create index coach_observations_instructor_idx on public.coach_observations (instructor_id);

create trigger coach_observations_touch before update on public.coach_observations
  for each row execute function public.touch_updated_at();

-- ── ٤) الإتاحة (RLS) ──────────────────────────────────────────

-- المدرب يرى استبيان الطفل إن كان مسندًا إليه بتسجيل/جلسة، أو بجلسة تعريفية مجدولة له.
create or replace function public.instructor_can_see_intake(p_child uuid)
returns boolean language sql stable security definer set search_path = public as $$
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

revoke execute on function public.instructor_can_see_intake(uuid) from public, anon;
grant execute on function public.instructor_can_see_intake(uuid) to authenticated;

alter table public.intake_assessments enable row level security;
alter table public.intro_sessions enable row level security;
alter table public.coach_observations enable row level security;

create policy intake_assessments_select_own on public.intake_assessments
  for select to authenticated using (guardian_id = auth.uid());
create policy intake_assessments_select_staff on public.intake_assessments
  for select to authenticated using (public.has_permission('canManageUsers'));
create policy intake_assessments_select_instructor on public.intake_assessments
  for select to authenticated using (public.instructor_can_see_intake(child_id));

create policy intro_sessions_select_own on public.intro_sessions
  for select to authenticated using (guardian_id = auth.uid());
create policy intro_sessions_select_staff on public.intro_sessions
  for select to authenticated using (public.has_permission('canManageUsers'));
create policy intro_sessions_select_instructor on public.intro_sessions
  for select to authenticated using (instructor_id is not null and instructor_id = public.my_instructor_id());

create policy coach_observations_select_instructor on public.coach_observations
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy coach_observations_select_staff on public.coach_observations
  for select to authenticated using (public.has_permission('canManageUsers'));

-- ── ٥) دوال الكتابة ───────────────────────────────────────────

create or replace function public.submit_intake_assessment(
  p_child uuid, p_version text, p_ratings jsonb,
  p_goals text default null, p_concerns text default null, p_strengths text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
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

revoke execute on function public.submit_intake_assessment(uuid, text, jsonb, text, text, text) from public, anon;
grant execute on function public.submit_intake_assessment(uuid, text, jsonb, text, text, text) to authenticated;

create or replace function public.request_intro_session(p_child uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  child_name text;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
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

revoke execute on function public.request_intro_session(uuid, text) from public, anon;
grant execute on function public.request_intro_session(uuid, text) to authenticated;

-- الإدارة تجدول الجلسة (مدرب + موعد + رابط) أو تلغيها.
create or replace function public.admin_update_intro_session(
  p_request uuid, p_status text, p_instructor uuid default null,
  p_at timestamptz default null, p_url text default null
) returns void language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.admin_update_intro_session(uuid, text, uuid, timestamptz, text) from public, anon;
grant execute on function public.admin_update_intro_session(uuid, text, uuid, timestamptz, text) to authenticated;

-- المدرب المسند يسجّل ملاحظاته؛ تكتمل الجلسة ويُبلَّغ ولي الأمر.
create or replace function public.submit_coach_observation(
  p_intro uuid, p_ratings jsonb, p_summary text, p_domain public.content_domain default null
) returns uuid language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.submit_coach_observation(uuid, jsonb, text, public.content_domain) from public, anon;
grant execute on function public.submit_coach_observation(uuid, jsonb, text, public.content_domain) to authenticated;
