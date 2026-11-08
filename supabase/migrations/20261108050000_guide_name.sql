-- ═══════════════════════════════════════════════════════════════
-- اسم المرشد في رحلة الأسبوع قابل للتعديل من اللوحة
-- ═══════════════════════════════════════════════════════════════
-- الغرض: عبارات المرشد (ترحيب، إتمام، راحة) تظهر للطفل باسم ثابت بلا شخصية كرتونية؛ الاسم الافتراضي «بوصلة»
--   (محايد الجنس ويناسب فكرة المسار) ويُعدَّل من /admin/engagement دون نشر جديد. يُحفظ داخل engagement.config.
-- الأثر: engagement_config() تُرجع الآن guideName (الافتراضي «بوصلة» إن لم يُحفظ)، وadmin_set_engagement_config تقبله
--   اختياريًا (1–20 حرفًا؛ إن غاب يبقى الاسم المحفوظ) فلا تنكسر الاستدعاءات القديمة. لا تغيير في الجداول. لا أثر مرئي ما دام المفتاح مغلقًا.
-- الرجوع: إعادة تعريف الدالتين بدون guideName (النسخة في 20261108030000_weekly_path.sql).
-- ═══════════════════════════════════════════════════════════════

-- إعدادات المسار: الهدف الأسبوعي، مهلة الإجابة (أيام)، والمستويات بنسبة اكتمال الخطة.
create or replace function public.engagement_config()
returns jsonb language plpgsql stable security definer set search_path = public as $$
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

create or replace function public.admin_set_engagement_config(p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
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
