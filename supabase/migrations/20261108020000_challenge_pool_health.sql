-- ═══════════════════════════════════════════════════════════════
-- صحة مخزون التحديات + إصلاح ترتيب الإسناد اليومي (المرحلة 0 من خطة الإثراء)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: إصلاح ترتيب الإسناد وكشف نفاد المخزون مبكرًا.
-- المشكلة: بعد استنفاد تحديات الجلسة الحالية كانت assign_daily_challenge تختار «الأسهل ثم الأقدم» من أي جلسة،
--   فقد يرى الطفل تحديًا من جلسة لم يصل إليها قبل مراجعة جلسة سابقة. ونفاد المخزون كان صامتًا (null بلا مؤشر).
-- الإصلاح (ترتيب ثابت قابل للتكرار، بلا أي اعتماد على أداء الطفل — ADR 0005 وقرارات 8 نوفمبر):
--   1) تحدي الجلسة الحالية  2) جلسة ماضية (الأقرب أولًا)  3) تحدٍّ غير مرتبط بجلسة
--   4) جلسة قادمة (الأقرب أولًا، كملاذ أخير)  ثم الأسهل ثم الأقدم ثم المعرّف.
-- admin_challenge_pool_health: مؤشرات للإدارة (أعداد فقط، بلا أسماء أطفال).
-- الرجوع: أعد تعريف assign_daily_challenge بالنسخة السابقة (20261103030000)، و drop function public.admin_challenge_pool_health();
-- ═══════════════════════════════════════════════════════════════

create or replace function public.assign_daily_challenge(p_enrollment uuid, p_date date)
returns uuid language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.assign_daily_challenge(uuid, date) from public, anon, authenticated;

-- ── مؤشرات صحة المخزون ────────────────────────────────────────
-- «جلسة مغطّاة» = لها 3 تحديات منشورة على الأقل (الحد الأدنى لأسبوع: 3 تحديات + واحد احتياطي).
create or replace function public.admin_challenge_pool_health()
returns jsonb language plpgsql stable security definer set search_path = public as $$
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

revoke execute on function public.admin_challenge_pool_health() from public, anon;
grant execute on function public.admin_challenge_pool_health() to authenticated;
