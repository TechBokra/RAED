-- ═══════════════════════════════════════════════════════════════
-- دعم الجلسات: طلبات التأجيل، البلاغات، تقييم الجلسة، مراجعة الجودة، الإشعارات
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: ما يحيط بالجلسة بعد توليدها — تغيير الموعد، الإبلاغ عن مشكلة (وفي مقدمتها
-- سلامة الطفل)، تقييم الجلسة من الطفل/الولي، ومراجعة جودة العينات.
--
-- القواعد (مصدرها «بداية الرحلة» وقرارات رائد):
--   • طلب التأجيل قبل الجلسة بـ24 ساعة على الأقل (للجميع)، ومرتان فقط في كل
--     تسجيل لولي الأمر/الطالب. المدرب بلا حد (وتُعرض طلباته للإدارة). الطلب المرفوض
--     أو الملغى لا يُحسب. الإدارة هي من تقرر، وتتحقق من تعارض مواعيد المدرب.
--   • «سلامة الطفل» و«قلق على الطفل» (إشارات خطر نفسي) بلاغات **عاجلة دائمًا**
--     حتى لو اختار المُبلّغ «عادي»، وتصل للإدارة فورًا (AI-BRIEF 3.5).
--   • كل الكتابة عبر دوال الخادم؛ لا insert/update مباشر من العميل على هذه الجداول.
--   • منح نقاط «إكمال الجلسة» عند تقرير حضور، و«تقييم الجلسة» عند تقييم الطفل.
--
-- ⚠️ روابط الإشعارات هنا مؤقتة (مسارات لوحة الإدارة تُحدَّد عند بناء الشاشات).
--
-- الترتيب: بعد 20261103030000_challenges_points_badges.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الأنواع ─────────────────────────────────────────────────

create type public.change_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');
create type public.incident_category as enum (
  'child_safety',     -- سلامة الطفل (عاجل دائمًا)
  'wellbeing_concern',-- قلق على الطفل نفسيًا (عاجل دائمًا)
  'conduct',          -- سلوك غير لائق
  'session_control',  -- الجلسة خرجت عن السيطرة
  'technical',        -- مشكلة تقنية
  'other'
);
create type public.incident_severity as enum ('normal', 'urgent');
create type public.incident_status as enum ('open', 'in_progress', 'resolved');

-- ── ٢) الجداول ────────────────────────────────────────────────

create table public.session_change_requests (
  id             uuid primary key default gen_random_uuid(),
  session_id     uuid not null references public.sessions (id) on delete cascade,
  requester_id   uuid not null references public.user_profiles (id) on delete cascade,
  requester_role text not null check (requester_role in ('guardian', 'student', 'instructor')),
  proposed_at    timestamptz not null,
  reason         text not null check (char_length(btrim(reason)) between 3 and 1000),
  status         public.change_request_status not null default 'pending',
  admin_note     text check (admin_note is null or char_length(admin_note) <= 1000),
  decided_by     uuid references public.user_profiles (id) on delete set null,
  decided_at     timestamptz,
  created_at     timestamptz not null default now()
);

create index session_change_requests_session_idx on public.session_change_requests (session_id, status);
-- طلب معلّق واحد فقط لكل جلسة
create unique index session_change_requests_one_pending
  on public.session_change_requests (session_id) where status = 'pending';

create table public.session_incidents (
  id              uuid primary key default gen_random_uuid(),
  session_id      uuid not null references public.sessions (id) on delete cascade,
  enrollment_id   uuid not null references public.enrollments (id) on delete cascade,
  child_id        uuid not null references public.child_profiles (id) on delete cascade,
  reporter_id     uuid not null references public.user_profiles (id) on delete cascade,
  reporter_role   text not null check (reporter_role in ('guardian', 'student', 'instructor')),
  category        public.incident_category not null,
  severity        public.incident_severity not null default 'normal',
  description     text not null check (char_length(btrim(description)) between 10 and 4000),
  status          public.incident_status not null default 'open',
  resolution_note text check (resolution_note is null or char_length(resolution_note) <= 2000),
  resolved_by     uuid references public.user_profiles (id) on delete set null,
  resolved_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index session_incidents_status_idx on public.session_incidents (status, severity, created_at desc);
create index session_incidents_session_idx on public.session_incidents (session_id);

create table public.session_feedback (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references public.sessions (id) on delete cascade,
  reviewer_id        uuid not null references public.user_profiles (id) on delete cascade,
  from_role          text not null check (from_role in ('guardian', 'student')),
  understanding      smallint not null check (understanding between 1 and 5),
  comfort            smallint not null check (comfort between 1 and 5),
  wants_to_continue  boolean not null,
  comment            text check (comment is null or char_length(comment) <= 1000),
  created_at         timestamptz not null default now(),
  unique (session_id, from_role)
);

-- مراجعة جودة العينات (مشرف الجودة)
create table public.session_qa_reviews (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  reviewer_id uuid not null references public.user_profiles (id) on delete restrict,
  score       smallint not null check (score between 1 and 5),
  notes       text check (notes is null or char_length(notes) <= 4000),
  created_at  timestamptz not null default now()
);

create index session_qa_reviews_session_idx on public.session_qa_reviews (session_id);

-- ── ٣) الإشعارات الداخلية ─────────────────────────────────────

create or replace function public.notify_user(p_user uuid, p_title text, p_message text, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (recipient_id, title, message, link)
  values (p_user, p_title, p_message, p_link);
end;
$$;

-- إشعار كل إداري يملك الصلاحية (المدير العام يملك كل الصلاحيات).
create or replace function public.notify_staff(p_permission text, p_title text, p_message text, p_link text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  insert into public.notifications (recipient_id, title, message, link)
  select p.id, p_title, p_message, p_link
    from public.user_profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
   where p.archived_at is null and p.suspended_at is null
     and (p.role = 'super_admin'
          or (p.role = 'general_supervisor' and p_permission = any (coalesce(r.permissions, '{}'))));
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function public.notify_user(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_staff(text, text, text, text) from public, anon, authenticated;

-- ── ٤) دور المستخدم في جلسة ────────────────────────────────────
-- يرجع 'instructor' | 'guardian' | 'student' | null.

create or replace function public.session_party_role(p_session uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
    when s.instructor_id is not null and s.instructor_id = public.my_instructor_id() then 'instructor'
    when e.guardian_id = auth.uid() then 'guardian'
    when exists (select 1 from public.child_profiles c where c.id = e.child_id and c.account_profile_id = auth.uid()) then 'student'
  end
  from public.sessions s join public.enrollments e on e.id = s.enrollment_id
  where s.id = p_session
$$;

-- ── ٥) طلبات التأجيل ──────────────────────────────────────────

create or replace function public.request_session_change(p_session uuid, p_proposed_at timestamptz, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  role_name text;
  used integer;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  if role_name is null then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'اكتب سبب التأجيل' using errcode = '23514';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null then
    raise exception 'لا يمكن تغيير موعد هذه الجلسة' using errcode = '23514';
  end if;
  if s.scheduled_at - now() < interval '24 hours' then
    raise exception 'تغيير الموعد يتطلب قبل الجلسة بـ24 ساعة على الأقل. للظروف الطارئة تواصل مع الدعم' using errcode = '23514';
  end if;
  if p_proposed_at < now() + interval '24 hours' or p_proposed_at > s.scheduled_at + interval '30 days' then
    raise exception 'الموعد المقترح يجب أن يكون بعد 24 ساعة على الأقل وخلال 30 يومًا من الموعد الأصلي' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_change_requests where session_id = p_session and status = 'pending') then
    raise exception 'يوجد طلب تغيير موعد معلّق لهذه الجلسة' using errcode = '23514';
  end if;

  if role_name in ('guardian', 'student') then
    select count(*) into used
      from public.session_change_requests r
      join public.sessions x on x.id = r.session_id
     where x.enrollment_id = s.enrollment_id
       and r.requester_role in ('guardian', 'student')
       and r.status in ('pending', 'approved');
    if used >= 2 then
      raise exception 'استُنفدت مرتا تغيير الموعد المتاحتان في هذا التسجيل' using errcode = '23514';
    end if;
  end if;

  insert into public.session_change_requests (session_id, requester_id, requester_role, proposed_at, reason)
  values (p_session, auth.uid(), role_name, p_proposed_at, btrim(p_reason))
  returning id into new_id;

  perform public.notify_staff('canManageEnrollments', 'طلب تغيير موعد جلسة',
    'وصل طلب تغيير موعد جلسة ويحتاج قرارًا.', '/admin/session-changes');
  return new_id;
end;
$$;

create or replace function public.cancel_session_change(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.session_change_requests
     set status = 'cancelled'
   where id = p_request and requester_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'الطلب غير موجود أو لا يمكن إلغاؤه' using errcode = '42501';
  end if;
end;
$$;

create or replace function public.decide_session_change(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  s record;
  e record;
  instructor_user uuid;
begin
  if not public.has_permission('canManageEnrollments') then
    raise exception 'ليس لديك صلاحية البت في طلبات التأجيل' using errcode = '42501';
  end if;
  select * into r from public.session_change_requests where id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'الطلب غير موجود أو سبق البتّ فيه' using errcode = '23514';
  end if;
  select * into s from public.sessions where id = r.session_id for update;
  select * into e from public.enrollments where id = s.enrollment_id;

  if p_approve then
    if s.status not in ('pending', 'scheduled', 'confirmed') then
      raise exception 'لم تعد الجلسة قابلة لتغيير الموعد' using errcode = '23514';
    end if;
    if s.instructor_id is not null and exists (
         select 1 from public.sessions o
          where o.instructor_id = s.instructor_id and o.id <> s.id
            and o.status in ('pending', 'scheduled', 'confirmed')
            and o.scheduled_at is not null
            and abs(extract(epoch from (o.scheduled_at - r.proposed_at))) < 2400) then
      raise exception 'يتعارض الموعد المقترح مع جلسة أخرى للمدرب' using errcode = '23514';
    end if;
    update public.sessions set scheduled_at = r.proposed_at, status = 'scheduled' where id = s.id;
  end if;

  update public.session_change_requests
     set status = case when p_approve then 'approved' else 'rejected' end::public.change_request_status,
         admin_note = p_note, decided_by = auth.uid(), decided_at = now()
   where id = r.id;

  select user_id into instructor_user from public.instructors where id = s.instructor_id;
  perform public.notify_user(r.requester_id,
    case when p_approve then 'تمت الموافقة على تغيير الموعد' else 'تعذّر تغيير الموعد' end,
    case when p_approve then 'تم تحديث موعد الجلسة.' else coalesce(nullif(btrim(p_note), ''), 'لم تتم الموافقة على الطلب.') end,
    '/account/sessions');
  if p_approve then
    if e.guardian_id <> r.requester_id then
      perform public.notify_user(e.guardian_id, 'تغيّر موعد جلسة', 'تم تحديث موعد إحدى الجلسات.', '/account/sessions');
    end if;
    if instructor_user is not null and instructor_user <> r.requester_id then
      perform public.notify_user(instructor_user, 'تغيّر موعد جلسة', 'تم تحديث موعد إحدى جلساتك.', '/instructor/sessions');
    end if;
  end if;
end;
$$;

-- ── ٦) البلاغات ───────────────────────────────────────────────

create or replace function public.report_incident(
  p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  e record;
  role_name text;
  sev public.incident_severity;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  if role_name is null then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_description, ''))) < 10 then
    raise exception 'اكتب ما حدث في سطر أو اثنين على الأقل' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = s.enrollment_id;

  -- ⚠️ سلامة الطفل والقلق عليه دائمًا عاجلان: لا يقرر المُبلّغ ذلك (قد يقلّل من الخطر لعدم تأكده).
  sev := case when p_category in ('child_safety', 'wellbeing_concern') then 'urgent' else p_severity end;

  insert into public.session_incidents
    (session_id, enrollment_id, child_id, reporter_id, reporter_role, category, severity, description)
  values (p_session, s.enrollment_id, e.child_id, auth.uid(), role_name, p_category, sev, btrim(p_description))
  returning id into new_id;

  perform public.notify_staff('canManageIncidents',
    case when sev = 'urgent' then 'بلاغ عاجل' else 'بلاغ جديد' end,
    'وصل بلاغ عن جلسة ويحتاج متابعة.', '/admin/incidents');
  return new_id;
end;
$$;

-- الإدارة تغيّر الحالة فقط وتكتب الملاحظة؛ التوقيع والوقت من الخادم.
create or replace function public.session_incidents_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null then return new; end if;

  if new.id is distinct from old.id or new.session_id is distinct from old.session_id
     or new.enrollment_id is distinct from old.enrollment_id or new.child_id is distinct from old.child_id
     or new.reporter_id is distinct from old.reporter_id or new.reporter_role is distinct from old.reporter_role
     or new.category is distinct from old.category or new.severity is distinct from old.severity
     or new.description is distinct from old.description or new.created_at is distinct from old.created_at then
    raise exception 'يمكن تعديل حالة البلاغ وملاحظة الحل فقط' using errcode = '42501';
  end if;

  if new.status = 'resolved' and old.status <> 'resolved' then
    new.resolved_by := auth.uid();
    new.resolved_at := now();
  elsif new.status <> 'resolved' then
    new.resolved_by := null;
    new.resolved_at := null;
  end if;
  return new;
end;
$$;

create trigger session_incidents_guard_trg
  before update on public.session_incidents
  for each row execute function public.session_incidents_guard();

-- ── ٧) تقييم الجلسة ───────────────────────────────────────────

create or replace function public.submit_session_feedback(
  p_session uuid, p_understanding smallint, p_comfort smallint, p_wants_to_continue boolean, p_comment text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  e record;
  role_name text;
  new_id uuid;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  role_name := case when found then public.session_party_role(p_session) end;
  -- ⚠️ `null not in (...)` = null (لا true)، فالفحص الصريح لـnull ضروري وإلا تجاوز غير الطرف الصلاحية.
  if role_name is null or role_name not in ('guardian', 'student') then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status <> 'completed' then
    raise exception 'يُفتح التقييم بعد اكتمال الجلسة' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = s.enrollment_id;

  begin
    insert into public.session_feedback (session_id, reviewer_id, from_role, understanding, comfort, wants_to_continue, comment)
    values (p_session, auth.uid(), role_name, p_understanding, p_comfort, p_wants_to_continue, nullif(btrim(coalesce(p_comment, '')), ''))
    returning id into new_id;
  exception when unique_violation then
    raise exception 'سبق إرسال التقييم لهذه الجلسة' using errcode = '23514';
  end;

  -- نقاط للطفل على تقييمه هو فقط.
  if role_name = 'student' then
    perform public.grant_points(e.child_id, 'session_feedback', 'session_feedback', p_session::text, 'تقييم الجلسة');
  end if;
  return new_id;
end;
$$;

-- تقرير الجلسة (تحديث لدالة سابقة): + نقاط «إكمال الجلسة» للطفل عند الحضور.
create or replace function public.submit_session_report(
  p_session uuid,
  p_attendance text,
  p_objectives_met text default null,
  p_participation smallint default null,
  p_summary text default null,
  p_home_recommendation text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  me uuid := public.my_instructor_id();
  report_id uuid;
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;

  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status in ('cancelled', 'unscheduled') or s.scheduled_at is null then
    raise exception 'لا يمكن كتابة تقرير لجلسة غير مجدولة أو ملغاة' using errcode = '23514';
  end if;
  if s.scheduled_at > now() then
    raise exception 'لا يمكن كتابة التقرير قبل موعد الجلسة' using errcode = '23514';
  end if;
  if p_attendance not in ('present', 'absent') then
    raise exception 'قيمة الحضور غير صحيحة' using errcode = '23514';
  end if;

  insert into public.session_reports
    (session_id, instructor_id, attendance, objectives_met, participation, summary, home_recommendation)
  values
    (p_session, me, p_attendance,
     case when p_attendance = 'present' then p_objectives_met end,
     case when p_attendance = 'present' then p_participation end,
     p_summary, p_home_recommendation)
  on conflict (session_id) do update set
    attendance = excluded.attendance,
    objectives_met = excluded.objectives_met,
    participation = excluded.participation,
    summary = excluded.summary,
    home_recommendation = excluded.home_recommendation
  returning id into report_id;

  update public.sessions
     set status = (case when p_attendance = 'present' then 'completed' else 'missed_student' end)::public.session_status
   where id = p_session;

  if p_attendance = 'present' then
    perform public.grant_points(
      (select e.child_id from public.enrollments e where e.id = s.enrollment_id),
      'session_completed', 'session_completed', p_session::text, 'إكمال الجلسة');
  end if;

  return report_id;
end;
$$;

-- ── ٨) صلاحيات التنفيذ ────────────────────────────────────────

revoke execute on function public.request_session_change(uuid, timestamptz, text) from public, anon;
revoke execute on function public.cancel_session_change(uuid) from public, anon;
revoke execute on function public.decide_session_change(uuid, boolean, text) from public, anon;
revoke execute on function public.report_incident(uuid, public.incident_category, public.incident_severity, text) from public, anon;
revoke execute on function public.submit_session_feedback(uuid, smallint, smallint, boolean, text) from public, anon;
grant execute on function public.request_session_change(uuid, timestamptz, text) to authenticated;
grant execute on function public.cancel_session_change(uuid) to authenticated;
grant execute on function public.decide_session_change(uuid, boolean, text) to authenticated;
grant execute on function public.report_incident(uuid, public.incident_category, public.incident_severity, text) to authenticated;
grant execute on function public.submit_session_feedback(uuid, smallint, smallint, boolean, text) to authenticated;
revoke execute on function public.session_party_role(uuid) from public, anon;
grant execute on function public.session_party_role(uuid) to authenticated;

-- ── ٩) RLS ────────────────────────────────────────────────────

alter table public.session_change_requests enable row level security;
alter table public.session_incidents       enable row level security;
alter table public.session_feedback        enable row level security;
alter table public.session_qa_reviews      enable row level security;

-- القراءة فقط من العميل؛ الكتابة عبر الدوال.
create policy change_requests_select on public.session_change_requests
  for select to authenticated using (
    requester_id = auth.uid()
    or public.has_permission('canManageEnrollments')
    or exists (select 1 from public.sessions s
               where s.id = session_id
                 and (s.enrollment_id = any (public.my_enrollment_ids()) or s.instructor_id = public.my_instructor_id()))
  );

-- البلاغ سري: المُبلّغ والإدارة المخوَّلة فقط (ولي الأمر لا يرى بلاغ المدرب والعكس).
create policy incidents_select on public.session_incidents
  for select to authenticated using (
    reporter_id = auth.uid() or public.has_permission('canManageIncidents')
  );
create policy incidents_update_staff on public.session_incidents
  for update to authenticated
  using (public.has_permission('canManageIncidents'))
  with check (public.has_permission('canManageIncidents'));

-- التقييم: صاحبه والإدارة المخوَّلة؛ المدرب لا يقرأ تقييمات جلساته (تُعرض مجمَّعة لاحقًا).
create policy feedback_select on public.session_feedback
  for select to authenticated using (
    reviewer_id = auth.uid() or public.has_permission('canViewReports') or public.has_permission('canReviewQuality')
  );

create policy qa_reviews_all on public.session_qa_reviews
  for all to authenticated
  using (public.has_permission('canReviewQuality'))
  with check (public.has_permission('canReviewQuality') and reviewer_id = auth.uid());
