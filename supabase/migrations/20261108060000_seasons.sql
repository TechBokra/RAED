-- ═══════════════════════════════════════════════════════════════
-- المواسم: فترات تحددها الإدارة برسالة ترحيب وشارة موسمية اختيارية
-- ═══════════════════════════════════════════════════════════════
-- الغرض: قرار المالك (8 نوفمبر): تواريخ المواسم تدخلها الإدارة لا تُحسب آليًا. الموسم = اسم + من/إلى (بتوقيت القاهرة) + رسالة قصيرة
--   ثابتة تظهر للطفل في بطاقة رحلة الأسبوع خلال الموسم. وتُنشأ له شارة بقاعدة جديدة season_activities {season, count}:
--   تُمنح لمن أتم count نشاطًا من رحلة الأسبوع بين تاريخي الموسم. لا توليد ولا بيانات شخصية.
-- الأثر: جدول seasons (يقرأ المفعّل كل مستخدم موثّق، ويكتب canManageContent فقط)، توسيع نوع قاعدة الشارات، وتوسيع evaluate_badges.
--   لا شيء يظهر للطفل ما دام المفتاح engagement.weekly_path مغلقًا (بطاقة الرحلة لا تُعرض).
-- الرجوع: drop table public.seasons cascade؛ وأعد badges_rule_type_check وevaluate_badges من 20261108030000_weekly_path.sql
--   (احذف أولًا أي شارة قاعدتها season_activities).
-- التحقق: supabase/tests/seasons.test.sql
-- ═══════════════════════════════════════════════════════════════

alter table public.badges drop constraint badges_rule_type_check;
alter table public.badges add constraint badges_rule_type_check check (
  rule ->> 'type' in (
    'challenges_completed', 'correct_streak', 'domain_challenges',
    'weekly_goal_streak', 'sessions_attended', 'feedback_given',
    'domain_sessions_completed', 'missions_done', 'reviews_done',
    'season_activities'
  )
);

create table public.seasons (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 2 and 60),
  starts_on  date not null,
  ends_on    date not null,
  message    text check (message is null or char_length(btrim(message)) between 3 and 200),
  is_active  boolean not null default true,
  created_by uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (ends_on - starts_on <= 120)
);
create index seasons_dates_idx on public.seasons (starts_on, ends_on) where is_active;
create trigger seasons_touch before update on public.seasons
  for each row execute function public.touch_updated_at();

alter table public.seasons enable row level security;
create policy seasons_select on public.seasons
  for select to authenticated using (is_active or public.has_permission('canManageContent') or public.is_admin());
create policy seasons_write on public.seasons
  for all to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));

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
