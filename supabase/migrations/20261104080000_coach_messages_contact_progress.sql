-- ═══════════════════════════════════════════════════════════════
-- الغرض: الشاشات الناقصة: «رسالتي من المدرب»، مراسلة ولي الأمر والمدرب، وتقدّم الطفل
-- ═══════════════════════════════════════════════════════════════
-- المصدر: «قائمة شاشات التطبيق المقترحة» (الطالب: رسالتي من المدرب + تقدّم؛ ولي الأمر: التواصل مع المدرب،
--   طلب لقاء، إرسال رسالة؛ المدرب: ملاحظات أولياء الأمور) و«خطة التشغيل المصغّرة» (التواصل البشري الموجّه).
-- مبادئ السلامة (منصة أطفال):
--   • لا محادثة حرة بين الطفل والمدرب: الطفل يقرأ رسالة أسبوعية قصيرة فقط ولا يردّ.
--   • التواصل بين ولي الأمر والمدرب داخل المنصة وبشأن اشتراك فعّال وبمدرب مسند فقط؛ ويُمنع وضع أرقام هاتف
--     أو روابط أو حسابات تواصل خارجية في أي رسالة (دالة contains_contact_info).
--   • حدّ يومي لعدد الرسائل لكل طرف في الاشتراك؛ وللإدارة (canManageUsers) إخفاء أي رسالة، ويُسجَّل ذلك في سجل التدقيق.
--   • لا كتابة مباشرة على الجدولين: كل الكتابة عبر دوال تتحقق من الصفة.
-- تقدّم الطفل: دالة child_progress تجمع الأرقام من الجداول الأصلية؛ وما فيه معنى «تقصير» (غياب، عدم تحقق
--   الأهداف) لا يُعاد لحساب الطفل نفسه، تطبيقًا لقرار «لا درجات سلبية» لواجهة الطفل.
-- الترتيب: بعد 20261104070000. الرجوع: drop function public.child_progress(uuid), public.admin_set_message_hidden(text, uuid, boolean),
--   public.mark_trainer_thread_read(uuid), public.send_trainer_message(uuid, text, text), public.mark_coach_message_read(uuid),
--   public.send_coach_message(uuid, text), public.instructor_assigned_to(uuid), public.contains_contact_info(text);
--   drop table public.trainer_messages, public.coach_messages;
-- ═══════════════════════════════════════════════════════════════

-- ── ١) كشف بيانات التواصل الخارجي ────────────────────────────────
-- يرفض: بريدًا (@)، روابط، نطاقات، أرقامًا طويلة (٩ أرقام متصلة، أو ١١ رقمًا تفصلها مسافات/شرطات)، وأسماء قنوات التواصل
-- الخارجية. التواريخ والأوقات العادية (12-11-2026 أو 5:30) لا تُرفض.
create or replace function public.contains_contact_info(p_text text)
returns boolean language sql immutable set search_path = public as $$
  select
    p_text ~* '(@|https?:|www\.|\.(com|net|org|info|me|io|app|link|ly)([^a-z]|$))'
    or p_text ~ '[0-9٠-٩۰-۹]{9,}'
    or p_text ~ '([0-9٠-٩۰-۹][ \-\.\(\)]*){11,}'
    or p_text ~* '(whats\s*app|telegram|snap\s*chat|instagram|facebook|messenger|واتس|وتس|تيليجرام|تليجرام|تلجرام|سناب|انستجرام|انستا|إنستجرام|فيسبوك|فيس بوك)'
$$;

-- المدرب المسند حاليًا للاشتراك.
create or replace function public.instructor_assigned_to(p_enrollment uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.my_instructor_id() is not null
     and exists (select 1 from public.enrollments e
                  where e.id = p_enrollment and e.instructor_id = public.my_instructor_id())
$$;

-- ── ٢) رسالتي من المدرب (أسبوعية، من المدرب إلى الطفل) ───────────────
create table public.coach_messages (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  child_id      uuid not null references public.child_profiles (id) on delete cascade,
  instructor_id uuid references public.instructors (id) on delete set null,
  week_start    date not null check (extract(dow from week_start) = 6),
  body          text not null check (char_length(body) between 1 and 500),
  read_at       timestamptz,
  hidden_at     timestamptz,
  hidden_by     uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (enrollment_id, week_start)
);

create index coach_messages_child_idx on public.coach_messages (child_id, week_start desc);
create index coach_messages_instructor_idx on public.coach_messages (instructor_id) where instructor_id is not null;
create index coach_messages_hidden_by_idx on public.coach_messages (hidden_by) where hidden_by is not null;

create trigger coach_messages_touch before update on public.coach_messages
  for each row execute function public.touch_updated_at();
create trigger coach_messages_audit after update on public.coach_messages
  for each row execute function public.audit_column_changes('hidden_at');

alter table public.coach_messages enable row level security;

-- الطفل وولي أمره يريان غير المخفي (ولي الأمر يرى ما يراه طفله: شفافية)؛ المدرب رسائله؛ الإدارة الكل.
create policy coach_messages_select_party on public.coach_messages
  for select to authenticated using (
    hidden_at is null and child_id = any (public.my_child_ids())
  );
create policy coach_messages_select_instructor on public.coach_messages
  for select to authenticated using (
    hidden_at is null and instructor_id is not null and instructor_id = public.my_instructor_id()
  );
create policy coach_messages_select_staff on public.coach_messages
  for select to authenticated using (
    public.has_permission('canViewReports') or public.has_permission('canManageUsers')
  );

-- المدرب المسند يكتب (أو يعدّل) رسالة أسبوعه. تعديل الرسالة نفسها ما دام الأسبوع نفسه.
create or replace function public.send_coach_message(p_enrollment uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e record;
  body_clean text := btrim(coalesce(p_body, ''));
  wk date := public.cairo_week_start(public.cairo_today());
  existing record;
  msg_id uuid;
  child_account uuid;
begin
  select en.id, en.child_id, en.status, en.instructor_id into e
    from public.enrollments en where en.id = p_enrollment;
  if not found or e.instructor_id is null or e.instructor_id is distinct from public.my_instructor_id() then
    raise exception 'هذه الرسالة لمدرب الاشتراك فقط' using errcode = '42501';
  end if;
  if e.status <> 'active' then
    raise exception 'لا يمكن إرسال رسالة إلا لاشتراك فعّال' using errcode = '23514';
  end if;
  if char_length(body_clean) < 1 then
    raise exception 'اكتب نص الرسالة' using errcode = '23514';
  end if;
  if char_length(body_clean) > 500 then
    raise exception 'الرسالة طويلة (الحد 500 حرف)' using errcode = '23514';
  end if;
  if public.contains_contact_info(body_clean) then
    raise exception 'لا تضع أرقام هاتف أو روابط أو حسابات تواصل في رسالة الطفل' using errcode = '23514';
  end if;

  select * into existing from public.coach_messages where enrollment_id = p_enrollment and week_start = wk for update;
  if found and existing.hidden_at is not null then
    raise exception 'أخفت الإدارة رسالة هذا الأسبوع، لا يمكن تعديلها' using errcode = '23514';
  end if;

  if found then
    update public.coach_messages set body = body_clean, read_at = null where id = existing.id;
    return existing.id;
  end if;

  insert into public.coach_messages (enrollment_id, child_id, instructor_id, week_start, body)
  values (p_enrollment, e.child_id, e.instructor_id, wk, body_clean)
  returning id into msg_id;

  select account_profile_id into child_account from public.child_profiles where id = e.child_id;
  perform public.notify_user(child_account, 'رسالة جديدة من مدربك', 'مدربك كتب لك رسالة هذا الأسبوع.', '/student/message');
  return msg_id;
end;
$$;

-- الطفل نفسه فقط (لا ولي الأمر) يعلّم الرسالة مقروءة.
create or replace function public.mark_coach_message_read(p_message uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.coach_messages m
     set read_at = coalesce(m.read_at, now())
   where m.id = p_message
     and exists (select 1 from public.child_profiles c where c.id = m.child_id and c.account_profile_id = auth.uid());
end;
$$;

-- ── ٣) مراسلة ولي الأمر والمدرب (محادثة لكل اشتراك) ──────────────────
create table public.trainer_messages (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  guardian_id   uuid not null references public.user_profiles (id) on delete cascade,
  instructor_id uuid references public.instructors (id) on delete set null,
  sender        text not null check (sender in ('guardian', 'instructor')),
  kind          text not null default 'message' check (kind in ('message', 'meeting_request')),
  body          text not null check (char_length(body) between 1 and 1000),
  read_at       timestamptz,
  hidden_at     timestamptz,
  hidden_by     uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  -- طلب اللقاء من ولي الأمر فقط
  check (kind = 'message' or sender = 'guardian')
);

create index trainer_messages_thread_idx on public.trainer_messages (enrollment_id, created_at);
create index trainer_messages_guardian_idx on public.trainer_messages (guardian_id);
create index trainer_messages_instructor_idx on public.trainer_messages (instructor_id) where instructor_id is not null;
create index trainer_messages_hidden_by_idx on public.trainer_messages (hidden_by) where hidden_by is not null;
create index trainer_messages_unread_idx on public.trainer_messages (enrollment_id, sender) where read_at is null;

create trigger trainer_messages_audit after update on public.trainer_messages
  for each row execute function public.audit_column_changes('hidden_at');

alter table public.trainer_messages enable row level security;

create policy trainer_messages_select_guardian on public.trainer_messages
  for select to authenticated using (hidden_at is null and guardian_id = auth.uid());
create policy trainer_messages_select_instructor on public.trainer_messages
  for select to authenticated using (hidden_at is null and public.instructor_assigned_to(enrollment_id));
create policy trainer_messages_select_staff on public.trainer_messages
  for select to authenticated using (
    public.has_permission('canViewReports') or public.has_permission('canManageUsers')
  );

-- إرسال رسالة أو طلب لقاء. المرسل: ولي أمر الاشتراك، أو مدربه المسند حاليًا.
create or replace function public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text default 'message')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  e record;
  who text;
  body_clean text := btrim(coalesce(p_body, ''));
  msg_id uuid;
  child_name text;
  instructor_user uuid;
begin
  select en.id, en.guardian_id, en.child_id, en.status, en.instructor_id into e
    from public.enrollments en where en.id = p_enrollment;
  if not found then
    raise exception 'الاشتراك غير موجود' using errcode = '23514';
  end if;

  if e.guardian_id = auth.uid() then
    who := 'guardian';
  elsif e.instructor_id is not null and e.instructor_id = public.my_instructor_id() then
    who := 'instructor';
  else
    raise exception 'لا تملك صلاحية المراسلة في هذا الاشتراك' using errcode = '42501';
  end if;

  if p_kind not in ('message', 'meeting_request') then
    raise exception 'نوع الرسالة غير صالح' using errcode = '23514';
  end if;
  if p_kind = 'meeting_request' and who <> 'guardian' then
    raise exception 'طلب اللقاء من ولي الأمر فقط' using errcode = '23514';
  end if;
  if e.status not in ('active', 'paused') then
    raise exception 'المراسلة متاحة لاشتراك فعّال فقط' using errcode = '23514';
  end if;
  if e.instructor_id is null then
    raise exception 'لم يُسنَد مدرب لهذا الاشتراك بعد' using errcode = '23514';
  end if;
  if char_length(body_clean) < 1 then
    raise exception 'اكتب نص الرسالة' using errcode = '23514';
  end if;
  if char_length(body_clean) > 1000 then
    raise exception 'الرسالة طويلة (الحد 1000 حرف)' using errcode = '23514';
  end if;
  if public.contains_contact_info(body_clean) then
    raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل في الرسالة' using errcode = '23514';
  end if;
  -- حدّ يومي لكل طرف في الاشتراك (يمنع الإغراق)
  if (select count(*) from public.trainer_messages m
       where m.enrollment_id = p_enrollment and m.sender = who and m.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'بلغت الحد اليومي للرسائل، حاول غدًا' using errcode = '23514';
  end if;

  insert into public.trainer_messages (enrollment_id, guardian_id, instructor_id, sender, kind, body)
  values (p_enrollment, e.guardian_id, e.instructor_id, who, p_kind, body_clean)
  returning id into msg_id;

  select full_name into child_name from public.child_profiles where id = e.child_id;
  if who = 'guardian' then
    select user_id into instructor_user from public.instructors where id = e.instructor_id;
    perform public.notify_user(instructor_user,
      case when p_kind = 'meeting_request' then 'طلب لقاء من ولي أمر' else 'رسالة جديدة من ولي أمر' end,
      'بخصوص ' || coalesce(child_name, 'طالبك') || '.', '/instructor/messages/' || p_enrollment);
  else
    perform public.notify_user(e.guardian_id, 'رسالة جديدة من مدرب ' || coalesce(child_name, 'ابنك'),
      'ردّ مدرب ' || coalesce(child_name, 'ابنك') || ' متاح الآن.', '/account/messages/' || p_enrollment);
  end if;
  return msg_id;
end;
$$;

-- تعليم رسائل الطرف الآخر مقروءة (يُستدعى عند فتح المحادثة).
create or replace function public.mark_trainer_thread_read(p_enrollment uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  who text;
begin
  if exists (select 1 from public.enrollments e where e.id = p_enrollment and e.guardian_id = auth.uid()) then
    who := 'instructor';
  elsif public.instructor_assigned_to(p_enrollment) then
    who := 'guardian';
  else
    return;
  end if;
  update public.trainer_messages
     set read_at = now()
   where enrollment_id = p_enrollment and sender = who and read_at is null;
end;
$$;

-- ── ٤) إخفاء رسالة (الإدارة) ──────────────────────────────────────
create or replace function public.admin_set_message_hidden(p_kind text, p_id uuid, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'لا تملك صلاحية إدارة الرسائل' using errcode = '42501';
  end if;
  if p_kind = 'coach' then
    update public.coach_messages
       set hidden_at = case when p_hidden then now() else null end,
           hidden_by = case when p_hidden then auth.uid() else null end
     where id = p_id;
  elsif p_kind = 'trainer' then
    update public.trainer_messages
       set hidden_at = case when p_hidden then now() else null end,
           hidden_by = case when p_hidden then auth.uid() else null end
     where id = p_id;
  else
    raise exception 'نوع الرسالة غير صالح' using errcode = '23514';
  end if;
  get diagnostics n = row_count;
  if n = 0 then
    raise exception 'الرسالة غير موجودة' using errcode = '23514';
  end if;
end;
$$;

-- ── ٥) تقدّم الطفل ───────────────────────────────────────────────
-- الأرقام من الجداول الأصلية فقط. وصول: الطفل/ولي الأمر (my_child_ids)، مدرب يرى الطفل، الإدارة.
-- لحساب الطفل نفسه لا تُعاد مفاتيح attendance/objectives (لا درجات سلبية).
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
      'correct', (select count(*) from public.challenge_assignments a where a.child_id = p_child and a.is_correct),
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

-- ── ٦) الصلاحيات ───────────────────────────────────────────────────
revoke execute on function public.contains_contact_info(text) from public, anon;
revoke execute on function public.instructor_assigned_to(uuid) from public, anon;
revoke execute on function public.send_coach_message(uuid, text) from public, anon;
revoke execute on function public.mark_coach_message_read(uuid) from public, anon;
revoke execute on function public.send_trainer_message(uuid, text, text) from public, anon;
revoke execute on function public.mark_trainer_thread_read(uuid) from public, anon;
revoke execute on function public.admin_set_message_hidden(text, uuid, boolean) from public, anon;
revoke execute on function public.child_progress(uuid) from public, anon;
grant execute on function public.contains_contact_info(text) to authenticated;
grant execute on function public.instructor_assigned_to(uuid) to authenticated;
grant execute on function public.send_coach_message(uuid, text) to authenticated;
grant execute on function public.mark_coach_message_read(uuid) to authenticated;
grant execute on function public.send_trainer_message(uuid, text, text) to authenticated;
grant execute on function public.mark_trainer_thread_read(uuid) to authenticated;
grant execute on function public.admin_set_message_hidden(text, uuid, boolean) to authenticated;
grant execute on function public.child_progress(uuid) to authenticated;
