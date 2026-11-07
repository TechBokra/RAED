-- ═══════════════════════════════════════════════════════════════
-- الإشراف على المدربين (نسبة ومراجعات) وإلغاء/غياب المدرب بتعويض تلقائي
-- ═══════════════════════════════════════════════════════════════
-- الغرض: (١) ضبط الإشراف من لوحة التحكم: مدربون لكل مشرف، عدد الجلسات الأولى التي تُراجَع، ونسبة العينة بعدها،
--        مع مؤشر بمن لم تُراجَع جلساتهم. (٢) إلغاء المدرب جلسته بإخطار 24 ساعة دون أن يخسر الطفل جلسة،
--        وتوثيق الغياب، وتنبيه المشرف عند الغياب غير المبرَّر الثاني في الشهر.
-- الفكرة: الإعداد في site_settings (مفتاح quality.supervision، غير عام) يُكتب عبر admin_set_quality_setting بتحقق وتدقيق.
--          quality_supervision_overview() (لمن يملك canReviewQuality) تحسب المؤشرات في القاعدة كمصدر واحد:
--          «أول N جلسات» هي أول N جلسة مكتملة للمدرب زمنيًا، ويكفي مراجعة واحدة منها؛ وبعدها تُستحَق مراجعات بنسبة العينة.
--          الغياب يُوثَّق في instructor_absences بثلاثة أنواع: notice (إلغاء قبل 24 ساعة، مبرَّر)، late (إلغاء متأخر، غير مبرَّر
--          إلى أن تبرّره الإدارة)، no_show (لم يحضر، تسجّله الإدارة، غير مبرَّر). التعويض: تُؤجَّل الجلسة وكل ما بعدها المفتوح في
--          الاشتراك بمضاعفات أسبوع بحيث يقع الموعد البديل بعد 24 ساعة على الأقل؛ فلا يخسر الطفل جلسة والترتيب محفوظ.
-- الأثر: جدول instructor_absences؛ ست دوال (ضبط الإشراف، المؤشرات، إلغاء المدرب، تسجيل عدم الحضور، تبرير الغياب، التطبيق الداخلي).
--        لا تعديل على جداول قائمة. مؤشر «غاب المدرب» في لوحة KPI يبقى كما هو (يعتمد حالة الجلسة)؛ غياب المدرب الجديد يظهر في الجودة.
-- الرجوع: drop function public.admin_set_quality_setting(text, jsonb), public.quality_supervision_overview(),
--   public.instructor_cancel_session(uuid, text), public.admin_record_instructor_no_show(uuid, text),
--   public.admin_set_absence_justified(uuid, boolean, text), public.apply_instructor_absence(uuid, text, text);
--   drop table public.instructor_absences; delete from public.site_settings where key = 'quality.supervision'.
-- التحقق: supabase/tests/trainer_supervision_absence.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) إعداد الإشراف ───────────────────────────────────────────
create or replace function public.admin_set_quality_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  ratio integer;
  first_n integer;
  pct integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is distinct from 'quality.supervision' then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'traineesPerSupervisor') is distinct from 'number'
     or jsonb_typeof(p_value -> 'firstSessionsReviewed') is distinct from 'number'
     or jsonb_typeof(p_value -> 'samplePercent') is distinct from 'number' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  ratio := (p_value ->> 'traineesPerSupervisor')::numeric::integer;
  first_n := (p_value ->> 'firstSessionsReviewed')::numeric::integer;
  pct := (p_value ->> 'samplePercent')::numeric::integer;
  if (p_value ->> 'traineesPerSupervisor')::numeric <> ratio or ratio not between 2 and 30 then
    raise exception 'عدد المدربين لكل مشرف من 2 إلى 30.' using errcode = '23514';
  end if;
  if (p_value ->> 'firstSessionsReviewed')::numeric <> first_n or first_n not between 0 and 10 then
    raise exception 'الجلسات الأولى المراجَعة من 0 إلى 10.' using errcode = '23514';
  end if;
  if (p_value ->> 'samplePercent')::numeric <> pct or pct not between 0 and 100 then
    raise exception 'نسبة العينة من 0 إلى 100.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, jsonb_build_object('traineesPerSupervisor', ratio, 'firstSessionsReviewed', first_n, 'samplePercent', pct),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;
revoke execute on function public.admin_set_quality_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_quality_setting(text, jsonb) to authenticated;

-- ── ٢) غياب المدرب ─────────────────────────────────────────────
create table public.instructor_absences (
  id                    uuid primary key default gen_random_uuid(),
  instructor_id         uuid not null references public.instructors (id) on delete cascade,
  session_id            uuid references public.sessions (id) on delete set null,
  original_scheduled_at timestamptz not null,
  kind                  text not null check (kind in ('notice', 'late', 'no_show')),
  justified             boolean not null,
  reason                text not null check (char_length(reason) between 3 and 500),
  recorded_by           uuid references public.user_profiles (id) on delete set null,
  created_at            timestamptz not null default now()
);
create index instructor_absences_instructor_idx on public.instructor_absences (instructor_id, original_scheduled_at);
create index instructor_absences_session_idx on public.instructor_absences (session_id);
create index instructor_absences_recorded_by_idx on public.instructor_absences (recorded_by);

alter table public.instructor_absences enable row level security;
create policy instructor_absences_select_own on public.instructor_absences
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy instructor_absences_select_admin on public.instructor_absences
  for select to authenticated using (public.has_permission('canManageInstructors') or public.has_permission('canReviewQuality'));
-- لا سياسات كتابة: الدوال أدناه وحدها.

-- داخلي: لا يُستدعى من العميل. يوثّق الغياب، ويؤجّل الجلسة وما بعدها، ويُشعر الأسرة، وينبّه المشرف عند الثاني.
create or replace function public.apply_instructor_absence(p_session uuid, p_kind text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  s        public.sessions;
  e        public.enrollments;
  ins      public.instructors;
  orig     timestamptz;
  weeks    integer;
  shift    interval;
  just     boolean := (p_kind = 'notice');
  unjust   integer;
  conflict boolean;
  when_txt text;
  acct     uuid;
begin
  select * into s from public.sessions where id = p_session for update;
  select * into e from public.enrollments where id = s.enrollment_id;
  select * into ins from public.instructors where id = s.instructor_id;
  select account_profile_id into acct from public.child_profiles where id = e.child_id;
  orig := s.scheduled_at;
  weeks := greatest(1, ceil(extract(epoch from (now() + interval '24 hours' - orig)) / 604800.0)::integer);
  shift := weeks * interval '7 days';
  when_txt := to_char(orig at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI');

  insert into public.instructor_absences (instructor_id, session_id, original_scheduled_at, kind, justified, reason, recorded_by)
  values (s.instructor_id, s.id, orig, p_kind, just, p_reason, auth.uid());

  -- طلبات تغيير الموعد المعلّقة تصبح قديمة بعد التأجيل.
  update public.session_change_requests set status = 'cancelled'
   where status = 'pending'
     and session_id in (select id from public.sessions
                         where enrollment_id = s.enrollment_id and position >= s.position);

  update public.sessions set scheduled_at = scheduled_at + shift
   where enrollment_id = s.enrollment_id and position >= s.position
     and status in ('pending', 'scheduled', 'confirmed') and scheduled_at is not null;

  select exists (
    select 1
      from public.sessions a
      join public.sessions o on o.instructor_id = a.instructor_id and o.enrollment_id <> a.enrollment_id
       and o.status in ('pending', 'scheduled', 'confirmed') and o.scheduled_at is not null
       and abs(extract(epoch from (o.scheduled_at - a.scheduled_at))) < 2400
     where a.enrollment_id = s.enrollment_id and a.position >= s.position
       and a.status in ('pending', 'scheduled', 'confirmed') and a.scheduled_at is not null
  ) into conflict;

  perform public.notify_user(e.guardian_id, 'تأجيل جلسة بسبب المدرب',
    'تعذّر على المدرب حضور جلسة ' || when_txt || '. أُجّلت هذه الجلسة وما بعدها دون أن تخسر أيًّا منها، وموعدها الجديد في صفحة الجلسات.',
    '/account/sessions');
  if acct is not null and acct <> e.guardian_id then
    perform public.notify_user(acct, 'تأجيل جلسة',
      'تأجّلت جلستك ' || when_txt || ' لظرف عند المدرب. موعدها الجديد في صفحة الجلسات.', '/account/sessions');
  end if;
  if conflict then
    perform public.notify_staff('canManageEnrollments', 'تعارض بعد تأجيل جلسات مدرب',
      'أُجّلت جلسات اشتراك بسبب غياب مدرب وتتعارض مع جلسة أخرى له؛ راجع المواعيد.', '/admin/enrollments');
  end if;

  select count(*) into unjust from public.instructor_absences
   where instructor_id = s.instructor_id and not justified
     and date_trunc('month', original_scheduled_at at time zone 'Africa/Cairo') = date_trunc('month', orig at time zone 'Africa/Cairo');
  if not just and unjust >= 2 then
    perform public.notify_staff('canReviewQuality', 'غياب مدرب غير مبرَّر',
      'المدرب «' || ins.display_name || '» لديه ' || unjust || ' غياب غير مبرَّر هذا الشهر ويحتاج مراجعة مشرف.', '/admin/quality');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'instructor_absence', 'instructor', s.instructor_id::text,
          jsonb_build_object('kind', p_kind, 'justified', just, 'weeksShifted', weeks));
end;
$$;
revoke execute on function public.apply_instructor_absence(uuid, text, text) from public, anon, authenticated;

create or replace function public.instructor_cancel_session(p_session uuid, p_reason text)
returns text language plpgsql security definer set search_path = public as $$
declare
  me     uuid := public.my_instructor_id();
  s      public.sessions;
  reason text := btrim(coalesce(p_reason, ''));
  kind   text;
begin
  if me is null then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is distinct from me then
    raise exception 'الجلسة غير موجودة أو ليست لك' using errcode = '42501';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null or s.scheduled_at <= now() then
    raise exception 'لا يمكن إلغاء هذه الجلسة' using errcode = '23514';
  end if;
  if char_length(reason) < 3 or char_length(reason) > 500 then
    raise exception 'اكتب سبب الإلغاء (3 إلى 500 حرف)' using errcode = '23514';
  end if;
  kind := case when s.scheduled_at - now() >= interval '24 hours' then 'notice' else 'late' end;
  perform public.apply_instructor_absence(p_session, kind, reason);
  return kind;
end;
$$;
revoke execute on function public.instructor_cancel_session(uuid, text) from public, anon;
grant execute on function public.instructor_cancel_session(uuid, text) to authenticated;

create or replace function public.admin_record_instructor_no_show(p_session uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  s    public.sessions;
  note text := btrim(coalesce(p_note, ''));
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into s from public.sessions where id = p_session;
  if not found or s.instructor_id is null then
    raise exception 'الجلسة غير موجودة أو بلا مدرب' using errcode = '23514';
  end if;
  if s.status not in ('pending', 'scheduled', 'confirmed') or s.scheduled_at is null or s.scheduled_at > now() then
    raise exception 'تُسجَّل عدم الحضور لجلسة فات موعدها ولم تُغلق بتقرير' using errcode = '23514';
  end if;
  if char_length(note) < 3 or char_length(note) > 500 then
    raise exception 'اكتب ملاحظة (3 إلى 500 حرف)' using errcode = '23514';
  end if;
  perform public.apply_instructor_absence(p_session, 'no_show', note);
end;
$$;
revoke execute on function public.admin_record_instructor_no_show(uuid, text) from public, anon;
grant execute on function public.admin_record_instructor_no_show(uuid, text) to authenticated;

create or replace function public.admin_set_absence_justified(p_absence uuid, p_justified boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  update public.instructor_absences set justified = p_justified where id = p_absence;
  if not found then
    raise exception 'سجل الغياب غير موجود' using errcode = '23514';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'instructor_absence_justified', 'instructor_absence', p_absence::text,
          jsonb_build_object('justified', p_justified, 'note', left(btrim(coalesce(p_note, '')), 200)));
end;
$$;
revoke execute on function public.admin_set_absence_justified(uuid, boolean, text) from public, anon;
grant execute on function public.admin_set_absence_justified(uuid, boolean, text) to authenticated;

-- ── ٣) مؤشرات الإشراف ──────────────────────────────────────────
create or replace function public.quality_supervision_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  cfg      jsonb := coalesce((select value from public.site_settings where key = 'quality.supervision'), '{}'::jsonb);
  ratio    integer := coalesce((cfg ->> 'traineesPerSupervisor')::integer, 8);
  first_n  integer := coalesce((cfg ->> 'firstSessionsReviewed')::integer, 4);
  pct      integer := coalesce((cfg ->> 'samplePercent')::integer, 10);
  trainers integer;
  sups     integer;
  rows_j   jsonb;
begin
  if not public.has_permission('canReviewQuality') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select count(*) into trainers from public.instructors where status = 'active';
  select count(*) into sups
    from public.user_profiles p
    join public.admin_roles r on r.id = p.admin_role_id
   where p.role = 'general_supervisor' and p.archived_at is null and p.suspended_at is null
     and 'canReviewQuality' = any (r.permissions);

  with done as (
    select s.instructor_id, s.id,
           row_number() over (partition by s.instructor_id order by s.scheduled_at, s.id) as rn,
           exists (select 1 from public.session_qa_reviews q where q.session_id = s.id) as reviewed
      from public.sessions s
     where s.status = 'completed' and s.instructor_id is not null
  ), per as (
    select i.id, i.display_name,
           count(d.id) as completed,
           count(d.id) filter (where d.rn <= first_n) as in_window,
           coalesce(bool_or(d.reviewed) filter (where d.rn <= first_n), false) as window_reviewed,
           count(d.id) filter (where d.rn > first_n) as after_window,
           count(d.id) filter (where d.rn > first_n and d.reviewed) as after_reviewed,
           count(d.id) filter (where d.reviewed) as reviewed_total
      from public.instructors i
      left join done d on d.instructor_id = i.id
     where i.status = 'active'
     group by i.id, i.display_name
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', per.id,
           'name', per.display_name,
           'completed', per.completed,
           'reviewedTotal', per.reviewed_total,
           'needsFirstReview', (per.in_window > 0 and not per.window_reviewed),
           'sampleOwed', greatest(0, ceil(per.after_window * pct / 100.0)::integer - per.after_reviewed),
           'absencesMonth', (select count(*) from public.instructor_absences a
                              where a.instructor_id = per.id
                                and date_trunc('month', a.original_scheduled_at at time zone 'Africa/Cairo')
                                  = date_trunc('month', now() at time zone 'Africa/Cairo')),
           'unjustifiedMonth', (select count(*) from public.instructor_absences a
                                 where a.instructor_id = per.id and not a.justified
                                   and date_trunc('month', a.original_scheduled_at at time zone 'Africa/Cairo')
                                     = date_trunc('month', now() at time zone 'Africa/Cairo'))
         ) order by per.display_name), '[]'::jsonb)
    into rows_j
    from per;

  return jsonb_build_object(
    'config', jsonb_build_object('traineesPerSupervisor', ratio, 'firstSessionsReviewed', first_n, 'samplePercent', pct),
    'trainers', trainers,
    'supervisors', sups,
    'supervisorsNeeded', ceil(trainers::numeric / ratio)::integer,
    'rows', rows_j
  );
end;
$$;
revoke execute on function public.quality_supervision_overview() from public, anon;
grant execute on function public.quality_supervision_overview() to authenticated;
