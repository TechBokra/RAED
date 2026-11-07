-- ═══════════════════════════════════════════════════════════════
-- سرية المراهق: لا يرى ولي الأمر إجابات المراهق في المجالات الشخصية، ويرى «أُنجز + النقاط» فقط
-- ═══════════════════════════════════════════════════════════════
-- الغرض: حماية ثقة المراهق (الحد العمري والمجالات تُضبط من لوحة التحكم) مع بقاء ولي الأمر متابعًا للتقدّم كله.
-- الفكرة: لا جدول جديد. الإعداد في site_settings (مفتاح privacy.teen: enabled + fromAge + domains) عام القراءة
--          ليُعرض للمراهق ولولي الأمر بالنص نفسه. ولي الأمر (لا حساب الطفل نفسه) لا تُرجِع له سياسة القراءة
--          صفوف challenge_assignments لتحدٍّ من مجال محجوب إذا بلغ الطفل الحد العمري، فلا يرى الإجابة ولا الصواب
--          ولا الزمن. المدرب والإدارة وحساب الطفل نفسه لا يتأثرون. التقدّم والنقاط والسلسلة والتقارير الأسبوعية
--          تأتي من دوال SECURITY DEFINER فتبقى كما هي، ويُستثنى منها عدّ «الصواب» وزمن الإجابة للمجال المحجوب.
-- الأثر: دالتا مساعدة، استبدال سياسة قراءة واحدة، توسيع مفتاحي admin_set_policy_setting، وتعديل child_progress
--        وweekly_report_metrics. افتراضي: مفعّل من سن 13 للمجالات: النفسي والاجتماعي والديني.
-- الرجوع (يدويًا): أعد سياسة assignments_select_party إلى (child_id = any (my_child_ids()) or instructor... or is_admin()),
--   أعد child_progress وweekly_report_metrics من هجرتيهما الأصليتين، ثم drop function public.guardian_blocked_from_answer(uuid, uuid),
--   public.teen_answer_private(uuid, uuid); delete from public.site_settings where key = 'privacy.teen'.
-- التحقق: supabase/tests/teen_privacy.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الإعداد الافتراضي (مفعّل من 13) ──────────────────────────
insert into public.site_settings (key, value, is_public)
values ('privacy.teen', '{"enabled": true, "fromAge": 13, "domains": ["psychological", "social", "religious"]}'::jsonb, true)
on conflict (key) do nothing;

-- ── ٢) دوال المساعدة ───────────────────────────────────────────
-- هل إجابة هذا الطفل عن هذا التحدي «خاصة» الآن؟ (الإعداد مفعّل، بلغ الحد العمري، والمجال محجوب).
-- لا تفحص من يقرأ؛ تُستعمل في المقاييس المجمَّعة. غير قابلة للاستدعاء من العميل.
create or replace function public.teen_answer_private(p_child uuid, p_item uuid)
returns boolean language plpgsql stable security definer set search_path = public as $$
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

revoke execute on function public.teen_answer_private(uuid, uuid) from public, anon, authenticated;

-- هل القارئ الحالي ولي أمر (لا حساب الطفل نفسه) وإجابة هذا التحدي خاصة؟
create or replace function public.guardian_blocked_from_answer(p_child uuid, p_item uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
           select 1 from public.child_profiles c
            where c.id = p_child and c.guardian_id = auth.uid()
              and c.account_profile_id is distinct from auth.uid())
     and public.teen_answer_private(p_child, p_item)
$$;

revoke execute on function public.guardian_blocked_from_answer(uuid, uuid) from public, anon;
grant execute on function public.guardian_blocked_from_answer(uuid, uuid) to authenticated;

-- ── ٣) سياسة القراءة ───────────────────────────────────────────
drop policy assignments_select_party on public.challenge_assignments;
create policy assignments_select_party on public.challenge_assignments
  for select to authenticated using (
    (child_id = any (public.my_child_ids()) and not public.guardian_blocked_from_answer(child_id, item_id))
    or public.instructor_can_see_enrollment(enrollment_id)
    or public.is_admin()
  );

-- ── ٤) إعدادات السياسات: مفتاحان مسموحان الآن ─────────────────
create or replace function public.admin_set_policy_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = public as $$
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

revoke execute on function public.admin_set_policy_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_policy_setting(text, jsonb) to authenticated;

-- ── ٥) التقدّم: عدّ «الصواب» لا يكشف المجال المحجوب لولي الأمر ──
create or replace function public.child_progress(p_child uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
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

-- ── ٦) التقرير الأسبوعي: الصواب وزمن الإجابة بلا المجال المحجوب ──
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

revoke execute on function public.weekly_report_metrics(uuid, uuid, date) from public, anon, authenticated;
