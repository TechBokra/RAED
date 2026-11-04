-- ═══════════════════════════════════════════════════════════════
-- توافر المدرب الأسبوعي واقتراح المدربين المناسبين لاشتراك
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: (١) المدرب يحدد أوقاته الأسبوعية المتاحة بنفسه ويتحقق القالب في القاعدة لا في الواجهة وحدها؛
--   (٢) الإدارة ترى عند تعيين مدرب لاشتراك من يناسب موعد الطفل المفضّل ومن لديه سعة، فلا تُعيَّن الجلسات
--   على مدرب مشغول أو خارج أوقاته.
--
-- الفكرة:
--   • weekly_schedule: [{"day":1..7 (ISO)، "from":"HH:MM", "to":"HH:MM"}]. is_valid_weekly_schedule يفرض:
--     مصفوفة ≤ 28 نافذة، يوم 1–7، من < إلى، نافذة لا تقل عن مدة الجلسة (40 دقيقة)، ولا تداخل في اليوم الواحد.
--     يُفحص في instructors_guard لأي كاتب (المدرب أو الإدارة) فقط عند تغيّر الحقل.
--   • suggest_instructors(p_enrollment): للإدارة (canManageEnrollments). يرجع المدربين المعتمدين لمجالات الخطة
--     وفئتها مع: هل الموعد المفضّل داخل أوقات المدرب، هل يتعارض مع جلسة قائمة له، وحمل الشهر القادم
--     (جلساته المفتوحة خلال 30 يومًا + 4 جلسات للاشتراك الجديد ≤ 80 حسب حدود التشغيل). الترتيب: الأنسب أولًا.
--     اقتراح فقط: التعيين يبقى بقرار الإداري عبر assign_instructor.
--
-- الترتيب: بعد 20261104100000. التحقق: supabase/tests/instructor_availability.test.sql
-- الرجوع: drop function public.suggest_instructors(uuid); drop function public.is_valid_weekly_schedule(jsonb);
--   وإعادة تعريف instructors_guard من 20261103020000.
-- ═══════════════════════════════════════════════════════════════

create or replace function public.is_valid_weekly_schedule(p jsonb)
returns boolean language plpgsql immutable set search_path = public as $$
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
$$;

-- المدرب لا يغيّر حالته؛ وجدوله يجب أن يطابق القالب (لأي كاتب).
create or replace function public.instructors_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.has_permission('canManageInstructors') then
    if new.status is distinct from old.status or new.user_id is distinct from old.user_id then
      raise exception 'حالة المدرب تُعدَّل من الإدارة فقط' using errcode = '42501';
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

create or replace function public.suggest_instructors(p_enrollment uuid)
returns table (
  instructor_id uuid,
  display_name  text,
  slot_status   text,     -- fits | outside | no_schedule | no_slot
  has_conflict  boolean,
  month_load    integer,
  load_ok       boolean
)
language plpgsql stable security definer set search_path = public as $$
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
$$;

revoke execute on function public.suggest_instructors(uuid) from public, anon;
grant execute on function public.suggest_instructors(uuid) to authenticated;
