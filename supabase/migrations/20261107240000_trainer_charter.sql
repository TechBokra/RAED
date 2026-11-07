-- ═══════════════════════════════════════════════════════════════
-- ميثاق السلوك المهني ووحدة حماية الطفل: شرطان لاجتياز التدريب المشترك
-- ═══════════════════════════════════════════════════════════════
-- الغرض: لا يجتاز المدرب مرحلة «التدريب المشترك» قبل أن يوقّع ميثاق السلوك المهني بنفسه وتُسجَّل إدارةُ إتمامَه وحدةَ حماية الطفل.
-- الفكرة: جدول trainer_safeguarding بصف لكل مدرب: نسخة الميثاق الموقّعة وتاريخها، وتاريخ إتمام الوحدة ومن سجّله.
--          التوقيع عبر accept_trainer_charter (المدرب نفسه، النسخة الحالية فقط) وإتمام الوحدة عبر record_child_protection_module
--          (canManageInstructors). لا سياسات كتابة مباشرة. record_trainer_step تُستبدل بنسخة تضيف البوابة عند نجاح «training».
--          لا مرحلة جديدة في المسار (قرار المالك). المعفون (pipeline_exempt) يوقّعون الميثاق أيضًا لكن بلا بوابة.
--          رقم نسخة الميثاق في current_charter_version() وفي src/lib/instructor/charter.ts ويجب أن يتطابقا (اختبار وحدة يضمنه).
-- الأثر: جدول جديد، ثلاث دوال (النسخة الحالية، التوقيع، تسجيل الوحدة)، واستبدال record_trainer_step. لا تغيير على البيانات القائمة.
-- الرجوع: أعد record_trainer_step من 20261104120000؛
--   drop function public.accept_trainer_charter(text), public.record_child_protection_module(uuid, boolean), public.current_charter_version();
--   drop table public.trainer_safeguarding;
-- التحقق: supabase/tests/trainer_charter.test.sql
-- ═══════════════════════════════════════════════════════════════

create table public.trainer_safeguarding (
  instructor_id        uuid primary key references public.instructors (id) on delete cascade,
  charter_version      text,
  charter_accepted_at  timestamptz,
  module_completed_at  timestamptz,
  module_recorded_by   uuid references public.user_profiles (id) on delete set null,
  updated_at           timestamptz not null default now(),
  check ((charter_version is null) = (charter_accepted_at is null))
);
create index trainer_safeguarding_recorded_by_idx on public.trainer_safeguarding (module_recorded_by);

alter table public.trainer_safeguarding enable row level security;
create policy trainer_safeguarding_select_own on public.trainer_safeguarding
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy trainer_safeguarding_select_admin on public.trainer_safeguarding
  for select to authenticated using (public.has_permission('canManageInstructors'));
-- لا سياسات كتابة: الدالتان أدناه (security definer) وحدهما.

create or replace function public.current_charter_version()
returns text language sql immutable set search_path = public as $$ select '1.0'::text $$;
grant execute on function public.current_charter_version() to authenticated;
revoke execute on function public.current_charter_version() from public, anon;

create or replace function public.accept_trainer_charter(p_version text)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := public.my_instructor_id();
begin
  if me is null then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  if p_version is distinct from public.current_charter_version() then
    raise exception 'نسخة الميثاق قديمة: حدّث الصفحة وأعد القراءة' using errcode = '23514';
  end if;
  insert into public.trainer_safeguarding (instructor_id, charter_version, charter_accepted_at)
  values (me, p_version, now())
  on conflict (instructor_id) do update
    set charter_version = excluded.charter_version, charter_accepted_at = excluded.charter_accepted_at, updated_at = now();
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'trainer_charter_accepted', 'instructor', me::text, jsonb_build_object('version', p_version));
end;
$$;
revoke execute on function public.accept_trainer_charter(text) from public, anon;
grant execute on function public.accept_trainer_charter(text) to authenticated;

create or replace function public.record_child_protection_module(p_instructor uuid, p_done boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  ins public.instructors;
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into ins from public.instructors where id = p_instructor;
  if not found then
    raise exception 'المدرب غير موجود' using errcode = '23514';
  end if;
  insert into public.trainer_safeguarding (instructor_id, module_completed_at, module_recorded_by)
  values (p_instructor, case when p_done then now() end, case when p_done then auth.uid() end)
  on conflict (instructor_id) do update
    set module_completed_at = excluded.module_completed_at, module_recorded_by = excluded.module_recorded_by, updated_at = now();
  if p_done then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'سُجّل إتمامك وحدة حماية الطفل.', '/instructor/path');
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'child_protection_module_recorded', 'instructor', p_instructor::text, jsonb_build_object('done', p_done));
end;
$$;
revoke execute on function public.record_child_protection_module(uuid, boolean) from public, anon;
grant execute on function public.record_child_protection_module(uuid, boolean) to authenticated;

-- استبدال record_trainer_step: كما كانت، مع بوابة الميثاق والوحدة عند نجاح مرحلة «training».

create or replace function public.record_trainer_step(
  p_instructor uuid, p_step text, p_status text, p_score integer default null, p_note text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  ord     constant text[] := array['initial_test', 'documents', 'interview', 'training', 'final_test', 'practice'];
  labels  constant text[] := array['الاختبار التقديمي', 'مراجعة المستندات', 'المقابلة', 'التدريب المشترك', 'الاختبار النهائي', 'التدريب العملي'];
  idx     integer := array_position(ord, p_step);
  ins     public.instructors;
  is_test boolean := p_step in ('initial_test', 'final_test');
  score_v integer := p_score;
  note_v  text := nullif(btrim(coalesce(p_note, '')), '');
  complete boolean;
  sg      public.trainer_safeguarding;
  i       integer;
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  if idx is null then
    raise exception 'مرحلة غير معروفة' using errcode = '23514';
  end if;
  if p_status not in ('pending', 'passed', 'failed') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if note_v is not null and char_length(note_v) > 500 then
    raise exception 'الملاحظة طويلة (500 حرف كحد أقصى)' using errcode = '23514';
  end if;
  select * into ins from public.instructors where id = p_instructor;
  if not found then
    raise exception 'المدرب غير موجود' using errcode = '23514';
  end if;
  if ins.pipeline_exempt then
    raise exception 'هذا المدرب سابق لمسار الاعتماد ولا يحتاج مراحله' using errcode = '23514';
  end if;

  if is_test and p_status <> 'pending' then
    if score_v is null or score_v not between 0 and 100 then
      raise exception 'أدخل درجة الاختبار من 0 إلى 100' using errcode = '23514';
    end if;
    if p_status = 'passed' and score_v < 70 then
      raise exception 'حد النجاح 70: الدرجة % لا تكفي', score_v using errcode = '23514';
    end if;
    if p_status = 'failed' and score_v >= 70 then
      raise exception 'الدرجة % ناجحة (حد النجاح 70)', score_v using errcode = '23514';
    end if;
  else
    score_v := null;
  end if;

  if p_step = 'training' and p_status = 'passed' then
    select * into sg from public.trainer_safeguarding where instructor_id = p_instructor;
    if not found or sg.charter_version is distinct from public.current_charter_version() then
      raise exception 'لا يُجتاز التدريب المشترك قبل توقيع المدرب ميثاق السلوك المهني' using errcode = '23514';
    end if;
    if sg.module_completed_at is null then
      raise exception 'لا يُجتاز التدريب المشترك قبل إتمام وحدة حماية الطفل' using errcode = '23514';
    end if;
  end if;

  if p_status = 'passed' then
    for i in 1 .. idx - 1 loop
      if not exists (select 1 from public.trainer_pipeline_steps
                      where instructor_id = p_instructor and step = ord[i] and status = 'passed') then
        raise exception 'أكمل مرحلة «%» أولًا', labels[i] using errcode = '23514';
      end if;
    end loop;
  else
    for i in idx + 1 .. 6 loop
      if exists (select 1 from public.trainer_pipeline_steps
                  where instructor_id = p_instructor and step = ord[i] and status = 'passed') then
        raise exception 'لا تُعاد مرحلة سبقت مرحلة «%» الناجحة', labels[i] using errcode = '23514';
      end if;
    end loop;
  end if;

  insert into public.trainer_pipeline_steps (instructor_id, step, status, score, note, recorded_by, recorded_at)
  values (p_instructor, p_step, p_status, score_v, note_v, auth.uid(), now())
  on conflict (instructor_id, step) do update
    set status = excluded.status, score = excluded.score, note = excluded.note,
        recorded_by = excluded.recorded_by, recorded_at = excluded.recorded_at;

  complete := public.trainer_pipeline_complete(p_instructor);
  if complete and ins.status = 'pending_training' then
    update public.instructors set status = 'pending_approval' where id = p_instructor;
  elsif not complete and ins.status = 'pending_approval' then
    update public.instructors set status = 'pending_training' where id = p_instructor;
  end if;

  if p_status = 'passed' then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'اجتزت مرحلة «' || labels[idx] || '».' ||
      case when complete then ' اكتملت مراحلك وتنتظر قرار الاعتماد النهائي.' else '' end,
      '/instructor/path');
  elsif p_status = 'failed' then
    perform public.notify_user(ins.user_id, 'مسار الاعتماد',
      'لم تُجتز مرحلة «' || labels[idx] || '». ستتواصل معك الإدارة بالخطوة التالية.', '/instructor/path');
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'trainer_step_recorded', 'instructor', p_instructor::text,
          jsonb_build_object('step', p_step, 'status', p_status, 'score', score_v));
end;
$$;

revoke execute on function public.record_trainer_step(uuid, text, text, integer, text) from public, anon;
grant execute on function public.record_trainer_step(uuid, text, text, integer, text) to authenticated;
