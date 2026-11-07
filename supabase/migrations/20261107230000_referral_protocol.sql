-- ═══════════════════════════════════════════════════════════════
-- بروتوكول الإحالة لمتخصص: ثلاث درجات، مسؤول حماية الطفل، وقرار إبلاغ ولي الأمر من لوحة التحكم
-- ═══════════════════════════════════════════════════════════════
-- الغرض: عند القلق على سلامة طفل أو مراهق، تُصنَّف الحالة بدرجة واضحة، ويتولاها مسؤول معيّن، ويُوثَّق من أبلغ ومن قرّر وماذا فُعل.
-- الفكرة: لا جدول جديد؛ يُبنى على نظام البلاغات (session_incidents). درجات الإحالة: تربوية، نفسية أو سلوكية، خطر وشيك.
--          الإعداد في site_settings (مفتاح safeguarding، غير عام): المسؤول، وهل يُبلَّغ ولي الأمر تلقائيًا في الخطر الوشيك
--          (افتراضيًا لا: القرار للمسؤول، لأن إبلاغه قد يعرّض الطفل للخطر إن كان مصدره)، ومهلة المتابعة بالساعات.
--          التصنيف يتم عبر دالة واحدة محروسة (triage_incident) فلا يزوّر أحد «من قرّر» ولا وقته؛ والملاحظات تتراكم ولا تُمحى.
-- الأثر: نوع جديد، ستة أعمدة على session_incidents، دالتان (ضبط المسؤول، التصنيف)، وتعديل report_incident لإسناد العاجل
--        للمسؤول. بلا حذف تلقائي للبلاغات (تُحفظ أطول من التسجيلات). يحتاج مراجعة متخصص أو محامٍ قبل الإطلاق.
-- الرجوع (يدويًا): drop function public.triage_incident(uuid, public.referral_level, text, boolean),
--   public.admin_set_safeguarding_setting(jsonb); أعد report_incident وsession_incidents_guard من 20261103040000؛
--   alter table public.session_incidents drop column referral_level, drop column referral_note, drop column triaged_by,
--   drop column triaged_at, drop column guardian_informed_at, drop column handler_id; drop type public.referral_level;
--   delete from public.site_settings where key = 'safeguarding'.
-- التحقق: supabase/tests/referral_protocol.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) النوع والأعمدة ──────────────────────────────────────────
create type public.referral_level as enum (
  'pedagogical',   -- تربوية: تُعالج داخل البرنامج (المدرب والمشرف)
  'psychological', -- نفسية أو سلوكية: إحالة لمتخصص وإبلاغ ولي الأمر بالتوجيه
  'imminent'       -- خطر وشيك: تصرّف فوري من المسؤول
);

alter table public.session_incidents
  add column referral_level       public.referral_level,
  add column referral_note        text check (referral_note is null or char_length(referral_note) <= 8000),
  add column triaged_by           uuid references public.user_profiles (id) on delete set null,
  add column triaged_at           timestamptz,
  add column guardian_informed_at timestamptz,
  add column handler_id           uuid references public.user_profiles (id) on delete set null;

create index session_incidents_triaged_by_idx on public.session_incidents (triaged_by) where triaged_by is not null;
create index session_incidents_handler_idx on public.session_incidents (handler_id) where handler_id is not null;

-- ── ٢) الإعداد الافتراضي (غير عام: لا يقرؤه إلا الإداريون) ─────
insert into public.site_settings (key, value, is_public)
values ('safeguarding', '{"officerId": null, "notifyGuardianOnRed": false, "escalationHours": 4}'::jsonb, false)
on conflict (key) do nothing;

-- ── ٣) ضبط البروتوكول ─────────────────────────────────────────
create or replace function public.admin_set_safeguarding_setting(p_value jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  officer uuid;
  hours integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'notifyGuardianOnRed') is distinct from 'boolean'
     or jsonb_typeof(p_value -> 'escalationHours') is distinct from 'number'
     or coalesce(jsonb_typeof(p_value -> 'officerId'), '') not in ('string', 'null') then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  hours := (p_value ->> 'escalationHours')::numeric::integer;
  if (p_value ->> 'escalationHours')::numeric <> hours or hours not between 1 and 72 then
    raise exception 'مهلة المتابعة من 1 إلى 72 ساعة.' using errcode = '23514';
  end if;
  if jsonb_typeof(p_value -> 'officerId') = 'string' then
    begin
      officer := (p_value ->> 'officerId')::uuid;
    exception when invalid_text_representation then
      raise exception 'مسؤول الحماية غير صالح.' using errcode = '23514';
    end;
    -- المسؤول إداري فعّال يملك صلاحية البلاغات (وإلا لن يرى ما أُسند إليه).
    if not exists (
      select 1 from public.user_profiles p
        left join public.admin_roles r on r.id = p.admin_role_id
       where p.id = officer and p.archived_at is null and p.suspended_at is null
         and (p.role = 'super_admin'
              or (p.role = 'general_supervisor' and 'canManageIncidents' = any (coalesce(r.permissions, '{}'))))
    ) then
      raise exception 'مسؤول الحماية يجب أن يكون إداريًا فعّالًا يملك صلاحية البلاغات.' using errcode = '23514';
    end if;
  end if;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values ('safeguarding',
          jsonb_build_object('officerId', officer, 'notifyGuardianOnRed', (p_value ->> 'notifyGuardianOnRed')::boolean,
                             'escalationHours', hours),
          false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'safeguarding', jsonb_build_object('key', 'safeguarding'));
end;
$$;

revoke execute on function public.admin_set_safeguarding_setting(jsonb) from public, anon;
grant execute on function public.admin_set_safeguarding_setting(jsonb) to authenticated;

-- ── ٤) المسؤول الحالي (فعّال وصالح) أو null ───────────────────
create or replace function public.safeguarding_officer()
returns uuid language sql stable security definer set search_path = public as $$
  select p.id
    from public.site_settings s
    join public.user_profiles p on p.id::text = s.value ->> 'officerId'
   where s.key = 'safeguarding' and p.archived_at is null and p.suspended_at is null
$$;

revoke execute on function public.safeguarding_officer() from public, anon, authenticated;

-- ── ٥) البلاغ: العاجل يُسنَد للمسؤول ويُشعَر ──────────────────
create or replace function public.report_incident(
  p_session uuid, p_category public.incident_category, p_severity public.incident_severity, p_description text
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  s record;
  e record;
  role_name text;
  sev public.incident_severity;
  new_id uuid;
  officer uuid;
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
  officer := case when sev = 'urgent' then public.safeguarding_officer() end;

  insert into public.session_incidents
    (session_id, enrollment_id, child_id, reporter_id, reporter_role, category, severity, description, handler_id)
  values (p_session, s.enrollment_id, e.child_id, auth.uid(), role_name, p_category, sev, btrim(p_description), officer)
  returning id into new_id;

  perform public.notify_staff('canManageIncidents',
    case when sev = 'urgent' then 'بلاغ عاجل' else 'بلاغ جديد' end,
    'وصل بلاغ عن جلسة ويحتاج متابعة.', '/admin/incidents');
  -- المسؤول يُشعَر مباشرة إن كان لا يصله إشعار الإداريين (سُحبت صلاحيته بعد تعيينه).
  if officer is not null and not exists (
    select 1 from public.user_profiles p left join public.admin_roles r on r.id = p.admin_role_id
     where p.id = officer
       and (p.role = 'super_admin' or (p.role = 'general_supervisor' and 'canManageIncidents' = any (coalesce(r.permissions, '{}'))))
  ) then
    perform public.notify_user(officer, 'بلاغ عاجل بانتظارك', 'أُسند إليك بلاغ عاجل لحماية الطفل.', '/admin/incidents');
  end if;
  return new_id;
end;
$$;

-- ── ٦) حارس التحديث: حقول الإحالة عبر دالة التصنيف فقط ────────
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

  if (new.referral_level is distinct from old.referral_level or new.referral_note is distinct from old.referral_note
      or new.triaged_by is distinct from old.triaged_by or new.triaged_at is distinct from old.triaged_at
      or new.guardian_informed_at is distinct from old.guardian_informed_at or new.handler_id is distinct from old.handler_id)
     and coalesce(current_setting('raed.triage_rpc', true), '') <> 'on' then
    raise exception 'الإحالة والتصنيف من شاشة البلاغ فقط (تُوثَّق باسم من قرّر)' using errcode = '42501';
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

-- ── ٧) التصنيف والإحالة (موثَّق باسم من قرّر وتتراكم ملاحظاته) ──
create or replace function public.triage_incident(
  p_incident uuid, p_level public.referral_level, p_note text, p_inform_guardian boolean default false
) returns void language plpgsql security definer set search_path = public as $$
declare
  i record;
  e record;
  cfg jsonb;
  note text := btrim(coalesce(p_note, ''));
  inform boolean;
  stamp text;
begin
  if auth.uid() is null or not public.has_permission('canManageIncidents') then
    raise exception 'ليست لديك صلاحية إدارة البلاغات.' using errcode = '42501';
  end if;
  select * into i from public.session_incidents where id = p_incident for update;
  if not found then
    raise exception 'البلاغ غير موجود' using errcode = '23514';
  end if;
  if p_level is null then
    raise exception 'اختر درجة الإحالة' using errcode = '23514';
  end if;
  -- النفسية والخطر الوشيك تُوثَّقان دائمًا: ماذا فُعل ولمن أُحيلت.
  if p_level in ('psychological', 'imminent') and char_length(note) < 10 then
    raise exception 'اكتب ماذا فعلت ولمن أحلت الحالة (10 أحرف على الأقل)' using errcode = '23514';
  end if;
  if char_length(note) > 2000 then
    raise exception 'الملاحظة أطول من 2000 حرف' using errcode = '23514';
  end if;

  select value into cfg from public.site_settings where key = 'safeguarding';
  inform := coalesce(p_inform_guardian, false)
            or (p_level = 'imminent' and coalesce((cfg ->> 'notifyGuardianOnRed')::boolean, false));
  select * into e from public.enrollments where id = i.enrollment_id;

  stamp := to_char(now() at time zone 'Africa/Cairo', 'YYYY-MM-DD HH24:MI') || ' · ' ||
           case p_level when 'pedagogical' then 'تربوية' when 'psychological' then 'نفسية/سلوكية' else 'خطر وشيك' end;
  perform set_config('raed.triage_rpc', 'on', true);
  update public.session_incidents
     set referral_level = p_level,
         referral_note = case when note = '' then coalesce(referral_note, '') || case when referral_note is null then '' else E'\n' end || '[' || stamp || ']'
                              else coalesce(referral_note, '') || case when referral_note is null then '' else E'\n' end || '[' || stamp || '] ' || note end,
         triaged_by = auth.uid(),
         triaged_at = now(),
         handler_id = coalesce(handler_id, auth.uid()),
         status = case when status = 'open' then 'in_progress'::public.incident_status else status end,
         guardian_informed_at = case when inform and guardian_informed_at is null then now() else guardian_informed_at end
   where id = p_incident;
  perform set_config('raed.triage_rpc', 'off', true);

  -- إشعار ولي الأمر عام بلا تفاصيل: يطلب التواصل عبر المنصة فقط.
  if inform and i.guardian_informed_at is null then
    perform public.notify_user(e.guardian_id, 'رسالة مهمة من إدارة رائد',
      'نرجو التواصل مع إدارة رائد عبر المنصة بخصوص ابنكم. نحن في انتظاركم.', '/account');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'session_incidents', p_incident::text,
          jsonb_build_object('referral_level', p_level, 'guardian_informed', inform));
end;
$$;

revoke execute on function public.triage_incident(uuid, public.referral_level, text, boolean) from public, anon;
grant execute on function public.triage_incident(uuid, public.referral_level, text, boolean) to authenticated;
