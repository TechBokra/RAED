-- ═══════════════════════════════════════════════════════════════
-- الغرض: نموذج 70/30 (قرار المالك 7 نوفمبر): هدف الجلسة ونشاطها الأساسي ثابتان، والمدرب يكيّف الأمثلة والنقاش داخل الجلسة
--        ويسجّل ذلك في التقرير؛ ويمكنه اقتراح استبدال جلسة ببديل من المنهج المعتمد نفسه (نفس المحور) بموافقة مشرف الجودة
--        وبسقف نسبة من الخطة (الافتراضي 30%).
-- الفكرة: (١) session_reports.adaptation_note ملاحظة التكييف يراها ولي الأمر مع التقرير. (٢) جدول session_swap_requests:
--        replace = الهدف جلسة غير مستخدمة في اشتراك الطفل (خطط 12 و36)؛ reorder = الهدف جلسة أخرى مفتوحة في الاشتراك فتُبدَّل
--        المحتويات بين الجلستين (خطة 72) بلا حذف شيء من المنهج. التطبيق بتغيير sessions.program_session_id (التحديات والتقارير
--        الأسبوعية تتبعه تلقائيًا) ويبقى position ثابتًا. «المُكيَّف» = جلسة محتواها ليس محتوى موضعها الأصلي، والسقف = floor(عدد جلسات
--        الخطة × النسبة). النسبة إعداد curriculum.adaptation (maxPercent 0–50، الافتراضي 30) يُضبط عبر admin_set_curriculum_setting.
--        (٣) guardian_session_view: عنوان الجلسة الفعلي وسبب التكييف لأسرة الطفل (outline بحسب position لم يعد كافيًا).
-- الأثر: عمود على session_reports؛ جدول session_swap_requests؛ دوال: السقف، الضبط، الطلب، القرار، الإلغاء، عرض الأسرة؛
--        submit_session_report بمعامل سابع اختياري (النداءات القديمة تعمل).
-- الرجوع: drop function public.guardian_session_view(uuid[]), public.cancel_session_swap(uuid), public.decide_session_swap(uuid, boolean, text),
--   public.request_session_swap(uuid, uuid, text), public.admin_set_curriculum_setting(text, jsonb), public.curriculum_adaptation_max_percent(),
--   public.swap_projected_changes(uuid, uuid, uuid, uuid, uuid), public.session_adaptation_usage(uuid); drop table public.session_swap_requests;
--   alter table public.session_reports drop column adaptation_note؛ وإعادة submit_session_report ذات المعاملات الستة من 20261103040000.
-- التحقق: supabase/tests/curriculum_adaptation.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) ملاحظة التكييف في التقرير ───────────────────────────────
alter table public.session_reports
  add column adaptation_note text check (adaptation_note is null or char_length(adaptation_note) <= 1000);

drop function public.submit_session_report(uuid, text, text, smallint, text, text);

create or replace function public.submit_session_report(
  p_session uuid,
  p_attendance text,
  p_objectives_met text default null,
  p_participation smallint default null,
  p_summary text default null,
  p_home_recommendation text default null,
  p_adaptation_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  me uuid := public.my_instructor_id();
  report_id uuid;
  note text := nullif(btrim(coalesce(p_adaptation_note, '')), '');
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
  if note is not null and char_length(note) > 1000 then
    raise exception 'ملاحظة التكييف أطول من 1000 حرف' using errcode = '23514';
  end if;

  insert into public.session_reports
    (session_id, instructor_id, attendance, objectives_met, participation, summary, home_recommendation, adaptation_note)
  values
    (p_session, me, p_attendance,
     case when p_attendance = 'present' then p_objectives_met end,
     case when p_attendance = 'present' then p_participation end,
     p_summary, p_home_recommendation,
     case when p_attendance = 'present' then note end)
  on conflict (session_id) do update set
    attendance = excluded.attendance,
    objectives_met = excluded.objectives_met,
    participation = excluded.participation,
    summary = excluded.summary,
    home_recommendation = excluded.home_recommendation,
    adaptation_note = excluded.adaptation_note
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

revoke execute on function public.submit_session_report(uuid, text, text, smallint, text, text, text) from public, anon;
grant execute on function public.submit_session_report(uuid, text, text, smallint, text, text, text) to authenticated;

-- ── ٢) نسبة التكييف ───────────────────────────────────────────
create or replace function public.curriculum_adaptation_max_percent()
returns integer language sql stable security definer set search_path = public as $$
  select coalesce(
    (select (value ->> 'maxPercent')::numeric::integer from public.site_settings where key = 'curriculum.adaptation'),
    30)
$$;
revoke execute on function public.curriculum_adaptation_max_percent() from public, anon;
grant execute on function public.curriculum_adaptation_max_percent() to authenticated;

create or replace function public.admin_set_curriculum_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  pct integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is distinct from 'curriculum.adaptation' then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'maxPercent') is distinct from 'number' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  pct := (p_value ->> 'maxPercent')::numeric::integer;
  if (p_value ->> 'maxPercent')::numeric <> pct or pct not between 0 and 50 then
    raise exception 'نسبة التكييف من 0 إلى 50.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, jsonb_build_object('maxPercent', pct), false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;
revoke execute on function public.admin_set_curriculum_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_curriculum_setting(text, jsonb) to authenticated;

-- ── ٣) طلبات الاستبدال والتقديم ───────────────────────────────
create table public.session_swap_requests (
  id                      uuid primary key default gen_random_uuid(),
  session_id              uuid not null references public.sessions (id) on delete cascade,
  partner_session_id      uuid references public.sessions (id) on delete set null,
  enrollment_id           uuid not null references public.enrollments (id) on delete cascade,
  instructor_id           uuid not null references public.instructors (id) on delete cascade,
  kind                    text not null check (kind in ('replace', 'reorder')),
  from_program_session_id uuid references public.program_sessions (id) on delete set null,
  to_program_session_id   uuid references public.program_sessions (id) on delete set null,
  reason                  text not null check (char_length(btrim(reason)) between 3 and 500),
  status                  text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by              uuid references public.user_profiles (id) on delete set null,
  decided_at              timestamptz,
  decision_note           text check (decision_note is null or char_length(decision_note) <= 500),
  created_at              timestamptz not null default now(),
  check ((kind = 'replace' and partner_session_id is null) or (kind = 'reorder'))
);
create unique index session_swap_requests_one_pending on public.session_swap_requests (session_id) where status = 'pending';
create index session_swap_requests_partner_idx on public.session_swap_requests (partner_session_id);
create index session_swap_requests_enrollment_idx on public.session_swap_requests (enrollment_id, status);
create index session_swap_requests_instructor_idx on public.session_swap_requests (instructor_id, status);
create index session_swap_requests_decided_by_idx on public.session_swap_requests (decided_by);
create index session_swap_requests_from_idx on public.session_swap_requests (from_program_session_id);
create index session_swap_requests_to_idx on public.session_swap_requests (to_program_session_id);

alter table public.session_swap_requests enable row level security;
create policy session_swap_requests_select_own on public.session_swap_requests
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy session_swap_requests_select_staff on public.session_swap_requests
  for select to authenticated using (public.has_permission('canReviewQuality') or public.has_permission('canManageInstructors'));
-- لا سياسات كتابة: الدوال أدناه وحدها.

-- عدد الجلسات «المُكيَّفة» في اشتراك بعد افتراض أن الجلسة a صارت a_new والجلسة b صارت b_new (أيٌّ منهما قد يكون null).
create or replace function public.swap_projected_changes(p_enrollment uuid, p_a uuid, p_a_new uuid, p_b uuid, p_b_new uuid)
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer
    from public.sessions s
    join public.program_sessions ps
      on ps.id = case when s.id = p_a then p_a_new when s.id = p_b then p_b_new else s.program_session_id end
   where s.enrollment_id = p_enrollment and ps.position <> s.position
$$;
revoke execute on function public.swap_projected_changes(uuid, uuid, uuid, uuid, uuid) from public, anon, authenticated;

-- استهلاك التكييف في اشتراك جلسة: عدد المُكيَّف وسقف الخطة. لصاحب الجلسة (المدرب) ولمن يملك الجودة فقط.
create or replace function public.session_adaptation_usage(p_session uuid)
returns table (used integer, cap integer)
language sql stable security definer set search_path = public as $$
  select public.swap_projected_changes(s.enrollment_id, null, null, null, null),
         floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer
    from public.sessions s
    join public.enrollments e on e.id = s.enrollment_id
    join public.program_plans pl on pl.id = e.plan_id
   where s.id = p_session
     and (s.instructor_id = public.my_instructor_id() or public.has_permission('canReviewQuality'))
$$;
revoke execute on function public.session_adaptation_usage(uuid) from public, anon;
grant execute on function public.session_adaptation_usage(uuid) to authenticated;

create or replace function public.request_session_swap(p_session uuid, p_target uuid, p_reason text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  me      uuid := public.my_instructor_id();
  s       public.sessions;
  partner public.sessions;
  cur     public.program_sessions;
  tgt     public.program_sessions;
  cap     integer;
  projected integer;
  why     text := btrim(coalesce(p_reason, ''));
  req_id  uuid;
  ins_name text;
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;
  if char_length(why) < 3 or char_length(why) > 500 then
    raise exception 'اكتب سببًا تربويًا مختصرًا (3 إلى 500 حرف).' using errcode = '23514';
  end if;

  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (s.scheduled_at is not null and s.scheduled_at <= now()) then
    raise exception 'لا يمكن تكييف جلسة بدأت أو انتهت' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_swap_requests where status = 'pending'
              and (session_id in (s.id) or partner_session_id = s.id)) then
    raise exception 'لهذه الجلسة طلب معلّق بالفعل' using errcode = '23514';
  end if;

  select * into cur from public.program_sessions where id = s.program_session_id;
  if not found then
    raise exception 'جلسة المنهج الحالية غير معروفة' using errcode = '23514';
  end if;
  select * into tgt from public.program_sessions where id = p_target;
  if not found or tgt.status <> 'approved' or tgt.program_id <> cur.program_id or tgt.id = cur.id then
    raise exception 'البديل يجب أن يكون جلسة معتمدة أخرى من المنهج نفسه' using errcode = '23514';
  end if;
  if tgt.domain <> cur.domain then
    raise exception 'البديل يجب أن يكون من المحور نفسه' using errcode = '23514';
  end if;

  select * into partner from public.sessions
   where enrollment_id = s.enrollment_id and program_session_id = tgt.id limit 1;
  if found then
    -- الهدف تحمله جلسة أخرى في الاشتراك: تبديل مواضع المحتوى بين جلستين مفتوحتين لهذا المدرب
    if partner.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (partner.scheduled_at is not null and partner.scheduled_at <= now()) then
      raise exception 'جلسة البديل أُنجزت أو بدأت فلا تُبدَّل' using errcode = '23514';
    end if;
    if partner.instructor_id is distinct from me then
      raise exception 'جلسة البديل ليست لك' using errcode = '42501';
    end if;
    if exists (select 1 from public.session_swap_requests where status = 'pending'
                and (session_id = partner.id or partner_session_id = partner.id)) then
      raise exception 'جلسة البديل عليها طلب معلّق' using errcode = '23514';
    end if;
  end if;

  select floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer into cap
    from public.enrollments e join public.program_plans pl on pl.id = e.plan_id where e.id = s.enrollment_id;
  projected := public.swap_projected_changes(s.enrollment_id, s.id, tgt.id, partner.id, case when partner.id is not null then cur.id end);
  if projected > coalesce(cap, 0) then
    raise exception 'تجاوز حد التكييف لهذه الخطة (% من %)', projected, coalesce(cap, 0) using errcode = '23514';
  end if;

  insert into public.session_swap_requests
    (session_id, partner_session_id, enrollment_id, instructor_id, kind, from_program_session_id, to_program_session_id, reason)
  values (s.id, partner.id, s.enrollment_id, me, case when partner.id is null then 'replace' else 'reorder' end, cur.id, tgt.id, why)
  returning id into req_id;

  select display_name into ins_name from public.instructors where id = me;
  perform public.notify_staff('canReviewQuality', 'طلب تكييف جلسة',
    'المدرب «' || coalesce(ins_name, '') || '» يقترح ' || case when partner.id is null then 'استبدال' else 'تبديل موضع' end
    || ' جلسة «' || cur.title || '» بجلسة «' || tgt.title || '».', '/admin/quality');
  return req_id;
end;
$$;
revoke execute on function public.request_session_swap(uuid, uuid, text) from public, anon;
grant execute on function public.request_session_swap(uuid, uuid, text) to authenticated;

create or replace function public.cancel_session_swap(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_instructor_id();
  r  public.session_swap_requests;
begin
  if auth.uid() is null or me is null then
    raise exception 'هذه العملية للمدربين فقط' using errcode = '42501';
  end if;
  select * into r from public.session_swap_requests where id = p_request for update;
  if not found or r.instructor_id <> me then
    raise exception 'الطلب غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    raise exception 'الطلب ليس معلّقًا' using errcode = '23514';
  end if;
  update public.session_swap_requests set status = 'cancelled', decided_at = now() where id = p_request;
end;
$$;
revoke execute on function public.cancel_session_swap(uuid) from public, anon;
grant execute on function public.cancel_session_swap(uuid) to authenticated;

create or replace function public.decide_session_swap(p_request uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r        public.session_swap_requests;
  s        public.sessions;
  partner  public.sessions;
  e        public.enrollments;
  cap      integer;
  projected integer;
  note     text := nullif(btrim(coalesce(p_note, '')), '');
  to_title text;
  acct     uuid;
  ins_user uuid;
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  if note is not null and char_length(note) > 500 then
    raise exception 'الملاحظة أطول من 500 حرف' using errcode = '23514';
  end if;
  select * into r from public.session_swap_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status <> 'pending' then
    raise exception 'الطلب ليس معلّقًا' using errcode = '23514';
  end if;
  if not p_approve and note is null then
    raise exception 'اكتب سبب الرفض للمدرب.' using errcode = '23514';
  end if;

  select * into e from public.enrollments where id = r.enrollment_id;
  select ins.user_id into ins_user from public.instructors ins where ins.id = r.instructor_id;

  if p_approve then
    select * into s from public.sessions where id = r.session_id;
    if not found or s.program_session_id is distinct from r.from_program_session_id
       or s.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (s.scheduled_at is not null and s.scheduled_at <= now()) then
      raise exception 'تغيّرت الجلسة منذ الطلب؛ ارفضه ليعيد المدرب الاقتراح.' using errcode = '23514';
    end if;
    if r.kind = 'reorder' then
      select * into partner from public.sessions where id = r.partner_session_id;
      if not found or partner.program_session_id is distinct from r.to_program_session_id
         or partner.status not in ('unscheduled', 'pending', 'scheduled', 'confirmed') or (partner.scheduled_at is not null and partner.scheduled_at <= now()) then
        raise exception 'تغيّرت جلسة البديل منذ الطلب؛ ارفضه ليعيد المدرب الاقتراح.' using errcode = '23514';
      end if;
    elsif exists (select 1 from public.sessions where enrollment_id = r.enrollment_id and program_session_id = r.to_program_session_id) then
      raise exception 'البديل صار مستخدمًا في الاشتراك؛ ارفض الطلب.' using errcode = '23514';
    end if;

    select floor(pl.sessions_count * public.curriculum_adaptation_max_percent() / 100.0)::integer into cap
      from public.program_plans pl where pl.id = e.plan_id;
    projected := public.swap_projected_changes(r.enrollment_id, s.id, r.to_program_session_id,
                   partner.id, case when partner.id is not null then r.from_program_session_id end);
    if projected > coalesce(cap, 0) then
      raise exception 'التطبيق يتجاوز حد التكييف لهذه الخطة (% من %)', projected, coalesce(cap, 0) using errcode = '23514';
    end if;

    update public.sessions set program_session_id = r.to_program_session_id where id = s.id;
    if partner.id is not null then
      update public.sessions set program_session_id = r.from_program_session_id where id = partner.id;
    end if;
  end if;

  update public.session_swap_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         decided_by = auth.uid(), decided_at = now(), decision_note = note
   where id = r.id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), case when p_approve then 'approve' else 'reject' end, 'session_swap_request', r.id::text,
          jsonb_build_object('kind', r.kind, 'session', r.session_id));

  perform public.notify_user(ins_user,
    case when p_approve then 'اعتُمد تكييف الجلسة' else 'رُفض تكييف الجلسة' end,
    case when p_approve then 'اعتمد المشرف اقتراحك وتغيّر محتوى الجلسة.' else 'سبب الرفض: ' || note end,
    '/instructor/sessions/' || r.session_id::text);

  if p_approve then
    select title into to_title from public.program_sessions where id = r.to_program_session_id;
    select cp.account_profile_id into acct from public.child_profiles cp where cp.id = e.child_id;
    perform public.notify_user(e.guardian_id, 'كُيِّفت جلسة قادمة لطفلك',
      'اختار المدرب والمشرف لطفلك جلسة «' || coalesce(to_title, '') || '» لتناسبه أكثر. السبب: ' || r.reason, '/account/sessions');
    if acct is not null and acct <> e.guardian_id then
      perform public.notify_user(acct, 'كُيِّفت جلسة قادمة لك', 'تغيّر موضوع جلستك القادمة إلى «' || coalesce(to_title, '') || '».', '/account/sessions');
    end if;
  end if;
end;
$$;
revoke execute on function public.decide_session_swap(uuid, boolean, text) from public, anon;
grant execute on function public.decide_session_swap(uuid, boolean, text) to authenticated;

-- ── ٤) ما تراه الأسرة: العنوان الفعلي وسبب التكييف ─────────────────
create or replace function public.guardian_session_view(p_sessions uuid[])
returns table (session_id uuid, title text, adapted boolean, adaptation_reason text)
language sql stable security definer set search_path = public as $$
  select s.id, ps.title, (ps.position <> s.position),
         case when ps.position <> s.position then
           (select r.reason from public.session_swap_requests r
             where r.status = 'approved' and (r.session_id = s.id or r.partner_session_id = s.id)
             order by r.decided_at desc limit 1)
         end
    from public.sessions s
    left join public.program_sessions ps on ps.id = s.program_session_id
   where s.id = any (p_sessions) and s.enrollment_id = any (public.my_enrollment_ids())
$$;
revoke execute on function public.guardian_session_view(uuid[]) from public, anon;
grant execute on function public.guardian_session_view(uuid[]) to authenticated;
