-- ═══════════════════════════════════════════════════════════════
-- مسار اعتماد المدرب: اختبار ← مستندات ← مقابلة ← تدريب ← اختبار نهائي ← تدريب عملي
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: دليل اعتماد المدربين (V1.1) يحدد مراحل متتالية قبل الاعتماد النهائي. هذا الملف يجعل المسار نظامًا:
--   الإدارة تسجّل نتيجة كل مرحلة، والمدرب يتابع تقدّمه، ولا يُعتمد ولا يُفعَّل مدرب جديد قبل اكتمالها.
--
-- الفكرة:
--   • trainer_pipeline_steps: صف لكل (مدرب، مرحلة). المراحل بالترتيب: initial_test، documents، interview،
--     training، final_test، practice (مراقبة جلسات حقيقية وجلسات تحت إشراف). الكتابة عبر record_trainer_step فقط.
--   • الاختباران (التقديمي والنهائي) بدرجة 0–100 وحد النجاح 70. النتيجة تُسجَّل مع ملاحظة قصيرة.
--   • الترتيب مفروض: لا نجاح في مرحلة قبل نجاح ما سبقها، ولا إعادة فتح مرحلة سبقت مرحلة ناجحة.
--   • الحالة تتبع المسار تلقائيًا: اكتمال المراحل الست يرفع المدرب إلى pending_approval، وتراجع أي مرحلة يعيده
--     إلى pending_training. الاعتماد النهائي والتفعيل قرار الإدارة بعد ذلك.
--   • البوابة: لا اعتماد (trainer_accreditations → approved) ولا تفعيل (instructors → active) من مستخدم
--     إلا باكتمال المسار. المدربون الموجودون قبل هذا الملف معفون (pipeline_exempt) فلا يتعطل أحد.
--     الحقل لا يغيّره إلا من يملك canManageInstructors، ولا واجهة له (قرار تشغيلي بيد المالك من SQL).
--   • الأعمال الخارجة عن هذا الملف: رفع المستندات إلى تخزين خاص (المرحلة «مستندات» تسجَّل يدويًا الآن).
--
-- الترتيب: بعد 20261104110000. التحقق: supabase/tests/trainer_pipeline.test.sql
-- الرجوع: drop function public.record_trainer_step(uuid, text, text, integer, text);
--   drop function public.trainer_pipeline_complete(uuid); drop table public.trainer_pipeline_steps;
--   drop trigger accreditations_pipeline_guard_trg on public.trainer_accreditations;
--   drop function public.accreditations_pipeline_guard(); alter table public.instructors drop column pipeline_exempt;
--   وإعادة تعريف instructors_guard من 20261104110000.
-- ═══════════════════════════════════════════════════════════════

alter table public.instructors add column pipeline_exempt boolean not null default false;
-- من هم قبل المسار معفون (لا نعطّل مدربًا يعمل).
update public.instructors set pipeline_exempt = true;

create table public.trainer_pipeline_steps (
  id            uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.instructors (id) on delete cascade,
  step          text not null check (step in ('initial_test', 'documents', 'interview', 'training', 'final_test', 'practice')),
  status        text not null default 'pending' check (status in ('pending', 'passed', 'failed')),
  score         integer check (score is null or score between 0 and 100),
  note          text check (note is null or char_length(note) <= 500),
  recorded_by   uuid references public.user_profiles (id) on delete set null,
  recorded_at   timestamptz not null default now(),
  unique (instructor_id, step)
);
create index trainer_pipeline_steps_recorded_by_idx on public.trainer_pipeline_steps (recorded_by);

alter table public.trainer_pipeline_steps enable row level security;
create policy pipeline_select_own on public.trainer_pipeline_steps
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy pipeline_select_admin on public.trainer_pipeline_steps
  for select to authenticated using (public.has_permission('canManageInstructors'));
-- لا سياسات كتابة: record_trainer_step (security definer) وحدها.

create or replace function public.trainer_pipeline_complete(p_instructor uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select (select count(*) from public.trainer_pipeline_steps
           where instructor_id = p_instructor and status = 'passed') = 6
$$;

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
revoke execute on function public.trainer_pipeline_complete(uuid) from public, anon, authenticated;

-- البوابة: التفعيل يشترط اكتمال المسار (من مستخدم)، والمدرب لا يغيّر حالته ولا إعفاءه، وجدوله يطابق القالب.
create or replace function public.instructors_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if not public.has_permission('canManageInstructors') then
      if new.status is distinct from old.status or new.user_id is distinct from old.user_id
         or new.pipeline_exempt is distinct from old.pipeline_exempt then
        raise exception 'حالة المدرب تُعدَّل من الإدارة فقط' using errcode = '42501';
      end if;
    end if;
    if new.status = 'active' and old.status is distinct from 'active'
       and not new.pipeline_exempt and not public.trainer_pipeline_complete(new.id) then
      raise exception 'لا يُفعَّل المدرب قبل اجتياز كل مراحل مساره' using errcode = '23514';
    end if;
  end if;
  if new.weekly_schedule is distinct from old.weekly_schedule
     and not public.is_valid_weekly_schedule(new.weekly_schedule) then
    raise exception 'جدول التوافر غير صالح: نوافذ لا تقل عن 40 دقيقة، من قبل إلى، بلا تداخل في اليوم الواحد'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

create or replace function public.accreditations_pipeline_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  exempt boolean;
begin
  if auth.uid() is not null and new.status = 'approved'
     and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    select pipeline_exempt into exempt from public.instructors where id = new.instructor_id;
    if not coalesce(exempt, false) and not public.trainer_pipeline_complete(new.instructor_id) then
      raise exception 'لا يُعتمد المدرب قبل اجتياز كل مراحل مساره' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger accreditations_pipeline_guard_trg
  before insert or update on public.trainer_accreditations
  for each row execute function public.accreditations_pipeline_guard();

revoke execute on function public.accreditations_pipeline_guard() from public, anon, authenticated;
