-- ═══════════════════════════════════════════════════════════════
-- تسجيل الجلسات: مفتاح مغلق، مدة حفظ من الإعدادات، موافقة ولي الأمر، وتدقيق المشاهدة والحذف
-- ═══════════════════════════════════════════════════════════════
-- الغرض: تسجيل الجلسات لفترة محددة لضبط الجودة ومراجعة الشكاوى، على نمط منصة الرحلة، ومغلق حتى تفتحه الإدارة.
-- الفكرة: لا جدول جديد. الإعداد في site_settings (مفتاح sessions.recording: enabled + retentionDays)،
--          والموافقة عمود قائم enrollments.recording_consent_at لا يتغير إلا عبر دالة ولي الأمر (حارس مُشغِّل)،
--          والمشاهدة والحذف تُسجَّل في audit_logs بالرقم لا بالعدد. الحذف عند Daily والمهمة اليومية من الخادم.
-- الأثر: دالتان للإعداد والموافقة، دالة تدقيق، ومُشغِّل حارس. لا تسجيل يبدأ قبل أن تفتحه الإدارة وتوافق الأسرة.
-- الرجوع (يدويًا): drop function public.admin_set_policy_setting(text, jsonb), public.set_recording_consent(uuid, boolean),
--   public.audit_recording_event(text, uuid, text); drop trigger enrollments_recording_consent_guard_trg on public.enrollments;
--   drop function public.enrollments_recording_consent_guard(); delete from public.site_settings where key = 'sessions.recording';
-- التحقق: supabase/tests/session_recording.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) إعدادات السياسات (عامة القراءة لأن المدة تُعرض لولي الأمر) ──
create or replace function public.admin_set_policy_setting(p_key text, p_value jsonb)
returns void
language plpgsql security definer set search_path = public as $$
declare
  days integer;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_key is distinct from 'sessions.recording' then
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object'
     or jsonb_typeof(p_value -> 'enabled') is distinct from 'boolean'
     or jsonb_typeof(p_value -> 'retentionDays') is distinct from 'number' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;
  days := (p_value ->> 'retentionDays')::numeric::integer;
  if (p_value ->> 'retentionDays')::numeric <> days or days not between 1 and 90 then
    raise exception 'مدة الحفظ من 1 إلى 90 يومًا.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, jsonb_build_object('enabled', (p_value ->> 'enabled')::boolean, 'retentionDays', days),
          true, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = true, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;

revoke execute on function public.admin_set_policy_setting(text, jsonb) from public, anon;
grant execute on function public.admin_set_policy_setting(text, jsonb) to authenticated;

-- ── ٢) حارس موافقة التسجيل: لا تتغير إلا عبر دالة ولي الأمر ─────
create or replace function public.enrollments_recording_consent_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.recording_consent_at is distinct from old.recording_consent_at
     and auth.uid() is not null
     and coalesce(current_setting('raed.recording_rpc', true), '') <> 'on' then
    raise exception 'موافقة التسجيل يمنحها ولي الأمر أو يسحبها من شاشة الاشتراك فقط' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger enrollments_recording_consent_guard_trg
  before update on public.enrollments
  for each row execute function public.enrollments_recording_consent_guard();

-- ── ٣) منح الموافقة أو سحبها (ولي أمر هذا الاشتراك فقط) ────────
create or replace function public.set_recording_consent(p_enrollment uuid, p_grant boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  e record;
  enabled boolean;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  select id, guardian_id, status into e from public.enrollments where id = p_enrollment;
  if not found or e.guardian_id is distinct from auth.uid() then
    raise exception 'الاشتراك غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if p_grant is null then
    raise exception 'قيمة غير صالحة' using errcode = '23514';
  end if;
  if p_grant then
    select coalesce((value ->> 'enabled')::boolean, false) into enabled
      from public.site_settings where key = 'sessions.recording';
    if not coalesce(enabled, false) then
      raise exception 'تسجيل الجلسات غير مفعّل حاليًا' using errcode = '23514';
    end if;
    if e.status = 'cancelled' then
      raise exception 'الاشتراك ملغى' using errcode = '23514';
    end if;
  end if;

  perform set_config('raed.recording_rpc', 'on', true);
  update public.enrollments
     set recording_consent_at = case when p_grant then now() else null end
   where id = p_enrollment;
  perform set_config('raed.recording_rpc', 'off', true);

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(),
          case when p_grant then 'recording_consent_granted' else 'recording_consent_withdrawn' end,
          'enrollments', p_enrollment::text, '{}'::jsonb);
end;
$$;

revoke execute on function public.set_recording_consent(uuid, boolean) from public, anon;
grant execute on function public.set_recording_consent(uuid, boolean) to authenticated;

-- ── ٤) تدقيق مشاهدة التسجيل وحذفه ─────────────────────────────
-- المشاهدة لمن يملك صلاحية البلاغات، والحذف لمدير النظام وحده. يُسجَّل رقم التسجيل لا عدده.
create or replace function public.audit_recording_event(p_action text, p_session uuid, p_recording text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_action = 'recording_opened' then
    if not public.has_permission('canManageIncidents') then
      raise exception 'مشاهدة التسجيلات لمن يملك صلاحية البلاغات.' using errcode = '42501';
    end if;
  elsif p_action in ('recording_deleted', 'recordings_purged_manual') then
    if not public.is_super_admin() then
      raise exception 'حذف التسجيلات لمدير النظام وحده.' using errcode = '42501';
    end if;
  else
    raise exception 'إجراء غير معروف.' using errcode = '23514';
  end if;
  if p_recording is null or char_length(p_recording) not between 1 and 2000 then
    raise exception 'رقم التسجيل غير صالح.' using errcode = '23514';
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), p_action, 'sessions', p_session::text, jsonb_build_object('recording', p_recording));
end;
$$;

revoke execute on function public.audit_recording_event(text, uuid, text) from public, anon;
grant execute on function public.audit_recording_event(text, uuid, text) to authenticated;
