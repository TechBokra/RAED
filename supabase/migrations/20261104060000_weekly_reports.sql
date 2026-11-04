-- ═══════════════════════════════════════════════════════════════
-- التقارير الأسبوعية لأولياء الأمور
-- ═══════════════════════════════════════════════════════════════
-- الغرض (وثيقة المنتج/خطة التشغيل): ملخص أسبوعي تلقائي عن أداء الطفل في الجلسات والتحديات والنقاط والشارات،
--   يراجعه المدرب ويضيف توصيته قبل أن يراه ولي الأمر («التقرير تلقائي لكن المدرب مسؤول عن مراجعته»).
-- الأسبوع مصري: من السبت إلى الجمعة بتوقيت القاهرة. تُحسب المقاييس من الجداول الأصلية (لا أرقام مخترعة)،
--   وتُخزَّن لقطةً في المسودة، ويعاد حسابها ما دامت مسودة فقط؛ المنشور لا يتغير.
-- الصلاحيات: التوليد عبر الخادم فقط (service_role)؛ النشر للمدرب المسند أو من يملك canManageUsers؛
--   ولي الأمر يقرأ المنشور فقط.
-- الترتيب: بعد 20261104050000. الرجوع: drop function public.publish_weekly_report(uuid, text);
--   drop function public.generate_weekly_reports(date); drop function public.cairo_week_start(date); drop table public.weekly_reports.
-- ═══════════════════════════════════════════════════════════════

-- بداية الأسبوع (السبت) للتاريخ المعطى.
create or replace function public.cairo_week_start(p_date date)
returns date language sql immutable as $$
  select p_date - ((extract(dow from p_date)::int + 1) % 7)
$$;

create table public.weekly_reports (
  id            uuid primary key default gen_random_uuid(),
  child_id      uuid not null references public.child_profiles (id) on delete cascade,
  guardian_id   uuid not null references public.user_profiles (id) on delete cascade,
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  instructor_id uuid references public.instructors (id) on delete set null,
  week_start    date not null,
  metrics       jsonb not null check (jsonb_typeof(metrics) = 'object' and pg_column_size(metrics) <= 32768),
  coach_note    text check (coach_note is null or char_length(coach_note) <= 2000),
  status        text not null default 'draft' check (status in ('draft', 'published')),
  published_at  timestamptz,
  published_by  uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (child_id, week_start),
  check (extract(dow from week_start) = 6),
  check (status = 'draft' or published_at is not null)
);

create index weekly_reports_guardian_idx on public.weekly_reports (guardian_id, week_start desc);
create index weekly_reports_instructor_idx on public.weekly_reports (instructor_id, status) where instructor_id is not null;
create index weekly_reports_enrollment_idx on public.weekly_reports (enrollment_id);
create index weekly_reports_published_by_idx on public.weekly_reports (published_by) where published_by is not null;

create trigger weekly_reports_touch before update on public.weekly_reports
  for each row execute function public.touch_updated_at();

alter table public.weekly_reports enable row level security;

create policy weekly_reports_select_guardian on public.weekly_reports
  for select to authenticated using (guardian_id = auth.uid() and status = 'published');
create policy weekly_reports_select_instructor on public.weekly_reports
  for select to authenticated using (instructor_id is not null and instructor_id = public.my_instructor_id());
create policy weekly_reports_select_staff on public.weekly_reports
  for select to authenticated using (public.has_permission('canViewReports') or public.has_permission('canManageUsers'));

-- يحسب مقاييس أسبوع لطفل واشتراك (دالة داخلية).
create or replace function public.weekly_report_metrics(p_child uuid, p_enrollment uuid, p_week date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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
      'challenges_correct',  count(*) filter (where a.is_correct),
      'avg_time_ms', round(avg(a.time_ms) filter (where a.status = 'answered'))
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

revoke execute on function public.weekly_report_metrics(uuid, uuid, date) from public, anon, authenticated;

-- يولّد (أو يحدّث المسودات) تقارير أسبوع لكل اشتراك نشط له نشاط في الأسبوع. يرجع عدد التقارير المعالجة.
create or replace function public.generate_weekly_reports(p_week date)
returns integer language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.generate_weekly_reports(date) from public, anon, authenticated;

-- نشر التقرير (مع توصية المدرب): المدرب المسند أو من يملك canManageUsers. يُبلَّغ ولي الأمر.
create or replace function public.publish_weekly_report(p_report uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.publish_weekly_report(uuid, text) from public, anon;
grant execute on function public.publish_weekly_report(uuid, text) to authenticated;
