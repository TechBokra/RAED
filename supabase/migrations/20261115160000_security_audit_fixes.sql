-- ═══════════════════════════════════════════════════════════════════════════
-- إصلاحات التدقيق الأمني (15 نوفمبر 2026) — الدفعات أ، ب، ج، د
--
-- الغرض: إغلاق ما وجده التدقيق المستقل قبل تجربة أول 20 أسرة. المرجع: وثائق «التدقيق الأمني» في المشروع.
--
-- القرارات:
--  أ) بيانات الأطفال
--     ع-1  ولي الأمر لا يعدّل تاريخ ميلاد ابنه ولا أرشفته (كان يُسقط به سرية المراهق)، وكل تعديل يُدقَّق.
--          التصحيح المشروع لصاحب canManageUsers عبر سياسة تعديل جديدة (child_profiles_update_admin).
--     ع-2  المدرب الموقوف والحساب الموقوف لا يحصلان على معرّف مدرب ولا قائمة أبناء؛
--          ورؤية المدرب لملف الطفل تنتهي بعد 30 يومًا من انتهاء الاشتراك، ولا تُمنح إلا لمدرب نشط.
--     ك-3  تقرير الجلسة والتوصية الأسبوعية يمران بفلتر بيانات التواصل، ولا يقرأ حساب الطفل تقارير الجلسات،
--          وتعديل التقرير يُقفل بعد 7 أيام إلا لمشرف الجودة.
--  ب) فرض القواعد في القاعدة
--     ع-4  مفاتيح الإطلاق (feature_on) تُفحص داخل الدوال والمحفّزات، لا في الواجهة وحدها.
--          signup.open لا يُفرض هنا: المحفّز لا يميّز تسجيل الزائر من إنشاء الإدارة للحساب (يُغلق من إعدادات Auth).
--     م-2  إيصال الدفع لا يُسجَّل إلا عبر submit_payment_receipt (علامة raed.receipt_rpc كما في موافقة التسجيل).
--     م-3  طلب الانضمام: مفتاح الإطلاق وسقف 30 طلبًا في الساعة للمنصة كلها.
--  ج) صلاحيات الإدارة
--     ع-3  admin_role_id، وأي تعديل حالة على حساب إداري أو على حساب المستخدم نفسه: للمدير العام وحده.
--     م-1  (جزئي) is_admin() لا تشمل مشرفًا بلا أي صلاحية. تضييق السياسات لكل صلاحية يبقى لاحقًا.
--  د) م-4 سحب TRUNCATE/REFERENCES/TRIGGER من anon و authenticated، وكل كتابة مباشرة من anon.
--
-- الأثر: لا تغيير في البنية ولا في البيانات. دالة جديدة واحدة (feature_on). الكود الحالي يعمل قبلها وبعدها.
-- الترتيب: بعد الأساس 20261112210000. لا تعتمد على كود جديد.
-- التحقق: supabase/tests/security_audit_fixes.test.sql + بقية الاختبارات.
-- الرجوع: إعادة تعريف الدوال من ملف الأساس، وحذف feature_on والمحفّز child_profiles_audit، وإعادة GRANT.
-- ═══════════════════════════════════════════════════════════════════════════

-- ═══ أ-1 (ع-1): قفل تاريخ الميلاد والأرشفة والولي في ملف الطفل + تدقيق ═══
CREATE OR REPLACE FUNCTION public.child_profiles_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  guardian_role public.user_role;
  guardian_bd   date;
  account_role  public.user_role;
  link_ok       boolean := coalesce(current_setting('raed.member_link', true), '') = 'on';
  self_managed  boolean;
begin
  new.updated_at := now();

  select role, birth_date into guardian_role, guardian_bd from public.user_profiles where id = new.guardian_id;
  self_managed := new.guardian_id is not distinct from new.account_profile_id;
  if guardian_role is distinct from 'guardian'
     and not (self_managed and public.acts_as_guardian_role(guardian_role, guardian_bd)) then
    raise exception 'صاحب ملف الطفل يجب أن يكون ولي أمر' using errcode = '23514';
  end if;

  if new.account_profile_id is not null then
    select role into account_role from public.user_profiles where id = new.account_profile_id;
    if account_role is null or account_role not in ('student', 'member') then
      raise exception 'حساب الطفل يجب أن يكون بدور student أو member' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE' and auth.uid() is not null and not link_ok
     and new.account_profile_id is distinct from old.account_profile_id
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null and not link_ok
     and new.account_profile_id is not null
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;

  if tg_op = 'UPDATE' and auth.uid() is not null and not link_ok
     and (new.birth_date is distinct from old.birth_date
          or new.archived_at is distinct from old.archived_at
          or new.guardian_id is distinct from old.guardian_id)
     and not public.has_permission('canManageUsers') then
    raise exception 'تاريخ الميلاد وحالة الملف يعدّلهما الدعم فقط. تواصل معنا لتصحيح البيانات.' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- مسار التصحيح: صاحب canManageUsers يعدّل ملف الطفل (لم يكن للإدارة سياسة تعديل أصلًا)، وكل تعديل يُدقَّق.
DROP POLICY IF EXISTS child_profiles_update_admin ON public.child_profiles;
CREATE POLICY child_profiles_update_admin ON public.child_profiles FOR UPDATE TO authenticated
  USING (public.has_permission('canManageUsers')) WITH CHECK (public.has_permission('canManageUsers'));
DROP TRIGGER IF EXISTS child_profiles_audit ON public.child_profiles;
CREATE TRIGGER child_profiles_audit AFTER UPDATE ON public.child_profiles
  FOR EACH ROW EXECUTE FUNCTION public.audit_column_changes('birth_date', 'account_profile_id', 'archived_at', 'guardian_id');

-- ═══ أ-2 (ع-2 + ك-1): الموقوف لا يصل، ورؤية المدرب للطفل تنتهي بانتهاء الاشتراك ═══
CREATE OR REPLACE FUNCTION public.my_instructor_id() RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select i.id
    from public.instructors i
    join public.user_profiles p on p.id = i.user_id
   where i.user_id = auth.uid()
     and i.status <> 'suspended'
     and p.suspended_at is null and p.archived_at is null
   limit 1
$$;

CREATE OR REPLACE FUNCTION public.my_child_ids() RETURNS uuid[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(array_agg(id), '{}')
  from public.child_profiles
  where (guardian_id = auth.uid() or account_profile_id = auth.uid())
    and exists (select 1 from public.user_profiles me where me.id = auth.uid() and me.suspended_at is null and me.archived_at is null)
$$;

CREATE OR REPLACE FUNCTION public.my_enrollment_ids() RETURNS uuid[]
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(array_agg(e.id), '{}')
  from public.enrollments e
  where (e.guardian_id = auth.uid()
     or e.child_id = any (public.my_child_ids()))
    and exists (select 1 from public.user_profiles me where me.id = auth.uid() and me.suspended_at is null and me.archived_at is null)
$$;

CREATE OR REPLACE FUNCTION public.instructor_can_see_child(p_child uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1
    from public.enrollments e
    where e.child_id = p_child
      and exists (select 1 from public.instructors ai where ai.id = public.my_instructor_id() and ai.status = 'active')
      and (e.status in ('active', 'paused') or (e.status in ('completed', 'cancelled') and e.updated_at > now() - interval '30 days'))
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;

CREATE OR REPLACE FUNCTION public.instructor_can_see_enrollment(p_enrollment uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.enrollments e
    where e.id = p_enrollment
      and exists (select 1 from public.instructors ai where ai.id = public.my_instructor_id() and ai.status = 'active')
      and (e.status in ('active', 'paused') or (e.status in ('completed', 'cancelled') and e.updated_at > now() - interval '30 days'))
      and (e.instructor_id = public.my_instructor_id()
           or exists (select 1 from public.sessions s
                      where s.enrollment_id = e.id and s.instructor_id = public.my_instructor_id()))
  )
$$;

CREATE OR REPLACE FUNCTION public.instructor_can_see_intake(p_child uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.instructors ai where ai.id = public.my_instructor_id() and ai.status = 'active')
     and (
       public.instructor_can_see_child(p_child)
       or exists (
         select 1 from public.intro_sessions s
          where s.child_id = p_child
            and s.instructor_id = public.my_instructor_id()
            and (s.status = 'scheduled' or (s.status = 'completed' and s.scheduled_at > now() - interval '30 days'))
       )
     )
$$;

-- ═══ أ-3 (ك-3): تقرير الجلسة بلا بيانات تواصل، لا يقرؤه حساب الطفل، ويُقفل تعديله بعد 7 أيام ═══
CREATE OR REPLACE FUNCTION public.submit_session_report(p_session uuid, p_attendance text, p_objectives_met text DEFAULT NULL::text, p_participation smallint DEFAULT NULL::smallint, p_summary text DEFAULT NULL::text, p_home_recommendation text DEFAULT NULL::text, p_adaptation_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
  if public.contains_contact_info(coalesce(p_summary, '') || ' ' || coalesce(p_home_recommendation, '') || ' ' || coalesce(note, '')) then
    raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل في التقرير' using errcode = '23514';
  end if;
  if exists (select 1 from public.session_reports r where r.session_id = p_session and r.created_at < now() - interval '7 days')
     and not public.has_permission('canReviewQuality') then
    raise exception 'انتهت مهلة تعديل هذا التقرير (7 أيام). تواصل مع مشرف الجودة.' using errcode = '23514';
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

CREATE OR REPLACE FUNCTION public.publish_weekly_report(p_report uuid, p_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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

  if note_clean is not null and public.contains_contact_info(note_clean) then
    raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل في التوصية' using errcode = '23514';
  end if;
  update public.weekly_reports
     set status = 'published', coach_note = note_clean, published_at = now(), published_by = auth.uid()
   where id = p_report;

  select full_name into child_name from public.child_profiles where id = r.child_id;
  perform public.notify_user(r.guardian_id, 'تقرير الأسبوع جاهز',
    'تقرير ' || coalesce(child_name, 'ابنك') || ' الأسبوعي متاح الآن.', '/account/reports');
end;
$$;

DROP POLICY IF EXISTS session_reports_select ON public.session_reports;
CREATE POLICY session_reports_select ON public.session_reports FOR SELECT TO authenticated USING (
  (instructor_id = public.my_instructor_id())
  OR public.is_admin()
  OR (EXISTS (
    SELECT 1 FROM public.sessions s JOIN public.enrollments e ON e.id = s.enrollment_id
     WHERE s.id = session_reports.session_id
       AND e.guardian_id = (SELECT auth.uid())
       AND e.id = ANY (public.my_enrollment_ids())))
);

-- ═══ ب-1 (ع-4): مفاتيح الإطلاق تُفرض في القاعدة ═══
CREATE OR REPLACE FUNCTION public.feature_on(p_key text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(
    (select case when jsonb_typeof(s.value -> p_key) = 'boolean' then (s.value ->> p_key)::boolean end
       from public.site_settings s where s.key = 'features.flags'),
    p_key in ('signup.open', 'enrollment.open', 'trainers.applications_open'))
$$;
REVOKE ALL ON FUNCTION public.feature_on(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.feature_on(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  display_name text;
  want_member  boolean := (new.raw_user_meta_data ->> 'signup_kind') = 'member';
  bd           date;
  new_role     public.user_role := 'guardian';
begin
  display_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if display_name is null then
    display_name := coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'مستخدم');
  end if;

  -- «مستخدم»: فقط بتاريخ ميلاد صالح عمره 15–18. غير ذلك يبقى guardian (الأقل ضررًا، والخادم يتحقق قبلها).
  if want_member then
    if not public.feature_on('members.signup_open') then
      raise exception 'تسجيل «مستخدم» مغلق حاليًا' using errcode = '42501';
    end if;
    begin
      bd := (new.raw_user_meta_data ->> 'birth_date')::date;
    exception when others then
      bd := null;
    end;
    if bd is not null
       and bd <= current_date and bd > date '1990-01-01'
       and date_part('year', age(current_date, bd)) between 15 and 18 then
      new_role := 'member';
    else
      bd := null;
    end if;
  end if;

  insert into public.user_profiles (id, full_name, role, birth_date)
  values (new.id, left(display_name, 120), new_role, bd);
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION public.request_purchase(p_kind text, p_plan uuid DEFAULT NULL::uuid, p_session uuid DEFAULT NULL::uuid, p_note text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  me uuid := auth.uid();
  c record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
  child_age integer;
  target_name text;
  rid uuid;
  pl record;
  s record;
begin
  if me is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select cp.* into c
    from public.child_profiles cp
    join public.user_profiles u on u.id = cp.account_profile_id
   where cp.account_profile_id = me and cp.archived_at is null
     and u.archived_at is null and u.suspended_at is null;
  if not found then
    raise exception 'الطلب لحسابات الأبناء المرتبطة بولي أمر' using errcode = '42501';
  end if;
  if not public.feature_on('requests.student_open') then
    raise exception 'طلبات الطالب غير مفعّلة حاليًا' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('plan', 'workshop') then
    raise exception 'نوع الطلب غير صالح' using errcode = '23514';
  end if;
  if note_clean is not null then
    if char_length(note_clean) > 300 then
      raise exception 'الملاحظة طويلة (الحد 300 حرف)' using errcode = '23514';
    end if;
    if public.contains_contact_info(note_clean) then
      raise exception 'التواصل داخل المنصة فقط: لا تضع أرقام هاتف أو روابط أو حسابات تواصل' using errcode = '23514';
    end if;
  end if;
  if (select count(*) from public.purchase_requests where child_id = c.id and status = 'pending') >= 5 then
    raise exception 'لديك 5 طلبات بانتظار ولي أمرك. انتظر ردّه أو ألغِ أحدها' using errcode = '23514';
  end if;

  if p_kind = 'plan' then
    if p_plan is null then
      raise exception 'اختر الباقة' using errcode = '23514';
    end if;
    select pp.id, pp.name, pr.age_band, pr.is_active as program_active, pp.is_active as plan_active
      into pl
      from public.program_plans pp join public.programs pr on pr.id = pp.program_id
     where pp.id = p_plan;
    if not found or not pl.plan_active or not pl.program_active then
      raise exception 'هذه الباقة غير متاحة' using errcode = '23514';
    end if;
    if public.age_band_for(c.birth_date) is distinct from pl.age_band then
      raise exception 'هذه الباقة لا تناسب عمرك' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.purchase_requests
       where child_id = c.id and plan_id = p_plan and status = 'pending'
    ) then
      raise exception 'أرسلتَ طلبًا لهذه الباقة وهو بانتظار ولي أمرك' using errcode = '23514';
    end if;
    target_name := pl.name;
    insert into public.purchase_requests (child_id, guardian_id, requested_by, kind, plan_id, note)
    values (c.id, c.guardian_id, me, 'plan', p_plan, note_clean)
    returning id into rid;
  else
    if p_session is null then
      raise exception 'اختر موعد الورشة' using errcode = '23514';
    end if;
    select ws.id, ws.status, ws.starts_at, ws.capacity, o.title, o.status as offering_status, o.age_min, o.age_max
      into s
      from public.workshop_sessions ws join public.offerings o on o.id = ws.offering_id
     where ws.id = p_session;
    if not found or s.status <> 'scheduled' or s.offering_status <> 'published' then
      raise exception 'هذا الموعد غير متاح' using errcode = '23514';
    end if;
    if s.starts_at <= now() then
      raise exception 'انتهى موعد هذه الورشة' using errcode = '23514';
    end if;
    child_age := extract(year from age(current_date, c.birth_date))::integer;
    if s.age_min is not null and s.age_max is not null
       and (child_age < s.age_min or child_age > s.age_max) then
      raise exception 'عمرك خارج الفئة العمرية لهذه الورشة' using errcode = '23514';
    end if;
    if public.workshop_seats_taken(p_session) >= s.capacity then
      raise exception 'اكتملت مقاعد هذا الموعد' using errcode = '23514';
    end if;
    if exists (
      select 1 from public.purchase_requests
       where child_id = c.id and session_id = p_session and status = 'pending'
    ) then
      raise exception 'أرسلتَ طلبًا لهذا الموعد وهو بانتظار ولي أمرك' using errcode = '23514';
    end if;
    target_name := s.title;
    insert into public.purchase_requests (child_id, guardian_id, requested_by, kind, session_id, note)
    values (c.id, c.guardian_id, me, 'workshop', p_session, note_clean)
    returning id into rid;
  end if;

  perform public.notify_user(c.guardian_id, 'طلب جديد من ' || c.full_name,
    'يطلب ' || c.full_name || ' «' || target_name || '». راجع الطلب ووافق أو اعتذر قبل أي دفع.',
    '/account/requests');
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (me, 'create', 'purchase_requests', rid, jsonb_build_object('kind', p_kind, 'child_id', c.id));
  return rid;
end;
$$;

CREATE OR REPLACE FUNCTION public.send_trainer_message(p_enrollment uuid, p_body text, p_kind text DEFAULT 'message'::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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

  if not public.feature_on('messages.parent_trainer') then
    raise exception 'المراسلة غير مفعّلة حاليًا' using errcode = '42501';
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

CREATE OR REPLACE FUNCTION public.send_coach_message(p_enrollment uuid, p_body text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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
  if not public.feature_on('messages.coach') then
    raise exception 'رسالة المدرب غير مفعّلة حاليًا' using errcode = '42501';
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

-- م-3: طلب الانضمام: مفتاح الإطلاق + سقف عام في الساعة يكبح الإغراق من خارج الواجهة
CREATE OR REPLACE FUNCTION public.submit_join_request(p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text, p_degree text, p_major text, p_university text, p_graduation_year integer, p_has_experience boolean, p_experience_years integer, p_experience_description text, p_experience_age_bands public.age_band[], p_domains public.content_domain[], p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text, p_confirmed boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  rid uuid;
  email_clean text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.feature_on('trainers.applications_open') then
    raise exception 'استقبال طلبات الانضمام مغلق حاليًا' using errcode = '42501';
  end if;
  if (select count(*) from public.join_requests where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'استقبلنا طلبات كثيرة الآن. حاول بعد قليل.' using errcode = '23514';
  end if;
  if p_confirmed is not true then
    raise exception 'يلزم الإقرار بصحة البيانات' using errcode = '23514';
  end if;
  if p_birth_date is null or p_birth_date > (current_date - interval '21 years')::date then
    raise exception 'يشترط ألا يقل عمر المتقدم عن 21 سنة' using errcode = '23514';
  end if;
  if p_graduation_year is null or p_graduation_year > extract(year from current_date)::int then
    raise exception 'سنة التخرج غير صحيحة' using errcode = '23514';
  end if;
  -- بريد مسجّل كحساب: نمنع الطلب (تتولاه الإدارة بالترقية) برسالة عامة موحّدة مع حالة التكرار.
  if exists (select 1 from auth.users u where lower(u.email) = email_clean) then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end if;

  begin
    insert into public.join_requests (
      full_name, phone, email, city, birth_date, gender, degree, major, university, graduation_year,
      has_experience, experience_years, experience_description, experience_age_bands,
      domains, preferred_age_bands, tech_skills, signature_name
    ) values (
      btrim(p_full_name), btrim(p_phone), email_clean, btrim(p_city), p_birth_date, nullif(p_gender, ''),
      p_degree, btrim(p_major), btrim(p_university), p_graduation_year,
      p_has_experience, case when p_has_experience then p_experience_years end, nullif(btrim(coalesce(p_experience_description, '')), ''),
      coalesce(p_experience_age_bands, '{}'), p_domains, p_preferred_age_bands,
      coalesce(p_tech_skills, '{}'), btrim(p_signature_name)
    ) returning id into rid;
  exception when unique_violation then
    raise exception 'تعذّر استلام الطلب بهذه البيانات حاليًا. إن كنت قدّمت من قبل فسنتواصل معك' using errcode = '23514';
  end;

  perform public.notify_staff(
    'canManageInstructors', 'طلب انضمام مدرب جديد', btrim(p_full_name), '/admin/join-requests'
  );
end;
$$;

-- ب-2 (م-2 + ع-4): الاشتراك: مفتاح القبول، وتصفير حقول الدفع عند الإدراج، والإيصال عبر الدالة فقط
CREATE OR REPLACE FUNCTION public.enrollments_before_insert() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  c record;
  plan record;
  prog record;
  dc record;
  privileged boolean := (auth.uid() is null or public.has_permission('canManageEnrollments'));
begin
  select * into c from public.child_profiles where id = new.child_id;
  if not found then
    raise exception 'الطفل غير موجود' using errcode = '23514';
  end if;
  if c.guardian_id <> new.guardian_id then
    raise exception 'الطفل لا يتبع ولي الأمر هذا' using errcode = '42501';
  end if;
  if c.archived_at is not null then
    raise exception 'ملف الطفل مؤرشف' using errcode = '23514';
  end if;

  select * into plan from public.program_plans where id = new.plan_id;
  if not found or (not plan.is_active and not privileged) then
    raise exception 'هذه الخطة غير متاحة' using errcode = '23514';
  end if;
  select * into prog from public.programs where id = plan.program_id;
  if (not prog.is_active) and not privileged then
    raise exception 'هذا البرنامج غير متاح' using errcode = '23514';
  end if;

  if public.age_band_for(c.birth_date) is distinct from prog.age_band then
    raise exception 'عمر الطفل لا يناسب الفئة العمرية لهذا البرنامج' using errcode = '23514';
  end if;

  if not privileged then
    if not public.feature_on('enrollment.open') then
      raise exception 'الاشتراكات الجديدة مغلقة حاليًا' using errcode = '42501';
    end if;
    new.payment_reference := 'RAED-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
    new.payment_method := null;
    new.status := 'pending_payment';
    new.instructor_id := null;
    new.receipt_path := null;
    new.started_at := null;
    new.recording_consent_at := null;
    new.discount_amount := 0;
    new.discount_code_id := null;
  end if;

  -- كود الخصم: يُطبَّع ثم يُتحقق منه بقفل الصف. المعرّف والخصم يُحسبان هنا فقط.
  new.discount_code := nullif(upper(btrim(coalesce(new.discount_code, ''))), '');
  if new.discount_code is null then
    new.discount_code_id := null;
  else
    select * into dc from public.discount_codes where code = new.discount_code for update;
    if not found or not dc.is_active
       or (dc.valid_from is not null and now() < dc.valid_from)
       or (dc.valid_until is not null and now() > dc.valid_until)
       or (dc.max_uses is not null and dc.uses_count >= dc.max_uses) then
      raise exception 'كود الخصم غير صالح أو منتهي' using errcode = '23514';
    end if;
    new.discount_amount := least(
      case when dc.kind = 'percent' then round(plan.price_total * dc.value / 100, 2) else dc.value end,
      plan.price_total);
    new.discount_code_id := dc.id;
    update public.discount_codes set uses_count = uses_count + 1 where id = dc.id;
  end if;

  -- ⚠️ المبلغ يُحسب هنا دائمًا. لا يُقبل أي مبلغ من العميل.
  new.amount := greatest(plan.price_total - new.discount_amount, 0);
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION public.enrollments_before_update() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  can_confirm boolean := public.has_permission('canConfirmPayments');
  can_manage  boolean := public.has_permission('canManageEnrollments');
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;  -- الخادم
  end if;

  -- حقول ثابتة لكل أحد (عدا الخادم)
  if new.guardian_id is distinct from old.guardian_id
     or new.child_id is distinct from old.child_id
     or new.plan_id is distinct from old.plan_id
     or new.amount is distinct from old.amount
     or new.discount_code is distinct from old.discount_code
     or new.discount_code_id is distinct from old.discount_code_id
     or new.payment_reference is distinct from old.payment_reference then
    raise exception 'لا يمكن تعديل الولي أو الطفل أو الخطة أو المبلغ أو كود الخصم' using errcode = '42501';
  end if;

  if not (can_confirm or can_manage) then
    if (new.receipt_path is distinct from old.receipt_path
        or new.payment_method is distinct from old.payment_method
        or (new.status is distinct from old.status and new.status = 'awaiting_verification'))
       and coalesce(current_setting('raed.receipt_rpc', true), '') <> 'on' then
      raise exception 'إيصال الدفع يُرسَل من صفحة الاشتراك فقط' using errcode = '42501';
    end if;
    -- ولي الأمر
    if new.instructor_id is distinct from old.instructor_id
       or new.discount_amount is distinct from old.discount_amount
       or new.started_at is distinct from old.started_at then
      raise exception 'هذه الحقول تُعدَّل من الإدارة فقط' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if old.status = 'pending_payment' and new.status = 'awaiting_verification' then
        if new.receipt_path is null or new.payment_method is null then
          raise exception 'ارفع الإيصال واختر طريقة الدفع أولًا' using errcode = '23514';
        end if;
      elsif old.status in ('pending_payment', 'awaiting_verification') and new.status = 'cancelled' then
        null;  -- يلغي قبل التأكيد
      else
        raise exception 'لا يمكن تغيير حالة التسجيل بهذه الطريقة' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- إداري: تأكيد الدفع يحتاج canConfirmPayments تحديدًا
  if new.status is distinct from old.status and new.status = 'active' and not can_confirm then
    raise exception 'تأكيد الدفع يحتاج صلاحية canConfirmPayments' using errcode = '42501';
  end if;
  if new.status = 'active' and old.status <> 'active' and new.started_at is null then
    new.started_at := now();
  end if;
  return new;
end;
$$;

CREATE OR REPLACE FUNCTION public.submit_payment_receipt(p_enrollment uuid, p_method text, p_path text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  e record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into e from public.enrollments where id = p_enrollment;
  if not found or e.guardian_id is distinct from auth.uid() then
    raise exception 'الاشتراك غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if e.status is distinct from 'pending_payment' then
    raise exception 'لا يمكن إرسال إيصال لهذا الاشتراك الآن' using errcode = '23514';
  end if;

  -- المسار يجب أن يكون داخل مجلد هذا الولي وهذا الاشتراك، والملف موجود فعلًا.
  if p_path is null
     or char_length(p_path) > 200
     or p_path not like auth.uid()::text || '/' || p_enrollment::text || '/%'
     or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  perform set_config('raed.receipt_rpc', 'on', true);
  update public.enrollments
     set receipt_path = p_path, payment_method = p_method, status = 'awaiting_verification'
   where id = p_enrollment;
  perform set_config('raed.receipt_rpc', 'off', true);

  perform public.notify_staff('canConfirmPayments', 'إيصال دفع جديد',
    'وصل إيصال دفع ويحتاج مراجعة.', '/admin/enrollments');
end;
$$;

-- ═══ ج-1 (ع-3): الدور الإداري وحالة المديرين وحالة المستخدم نفسه للمدير العام وحده ═══
CREATE OR REPLACE FUNCTION public.user_profiles_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;  -- الخادم أو اتصال إداري مباشر
  end if;

  if new.id is distinct from old.id then
    raise exception 'لا يمكن تغيير معرّف الحساب' using errcode = '42501';
  end if;

  if new.role is distinct from old.role
     or new.admin_role_id is distinct from old.admin_role_id
     or new.suspended_at is distinct from old.suspended_at
     or new.suspension_reason is distinct from old.suspension_reason
     or new.archived_at is distinct from old.archived_at
     or new.birth_date is distinct from old.birth_date then

    if not public.has_permission('canManageUsers') then
      raise exception 'ليس لديك صلاحية تعديل الدور أو حالة الحساب أو تاريخ الميلاد' using errcode = '42501';
    end if;

    -- رفع أحد إلى مرتبة إدارية = للمدير العام وحده.
    if not public.is_super_admin() and (
         (new.role in ('general_supervisor', 'super_admin') and new.role is distinct from old.role)
         or new.admin_role_id is distinct from old.admin_role_id
         or old.role in ('general_supervisor', 'super_admin')
         or new.id = auth.uid()
       ) then
      raise exception 'الأدوار الإدارية وحسابات الإداريين وحالة حسابك للمدير العام فقط' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- ج-2 (م-1، جزئي): مشرف بلا أي صلاحية لا يُعدّ إداريًا في سياسات القراءة
CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.user_profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
    where p.id = auth.uid()
      and (p.role = 'super_admin'
           or (p.role = 'general_supervisor' and cardinality(coalesce(r.permissions, '{}')) > 0))
      and p.archived_at is null and p.suspended_at is null
  );
$$;

-- ═══ د-1 (م-4): سحب الامتيازات الزائدة. RLS يبقى، وهذه طبقة ثانية تحته ═══
REVOKE TRUNCATE, REFERENCES, TRIGGER ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE INSERT, UPDATE, DELETE ON TABLES FROM anon;
