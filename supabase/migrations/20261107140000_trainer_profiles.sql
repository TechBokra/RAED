-- الغرض: ملفات المدربين العامة: المدرب يكتب نبذته وتخصصاته وخبرته وصورته، والإدارة تراجع وتعتمد قبل أن يراها الزائر.
-- الفكرة: القيم المعتمدة تبقى في instructors (محروسة من تعديل المدرب)، وأي تعديل يمر عبر طلب مراجعة؛ والزائر يقرأ دالة public_trainers() لا الجدول.
-- الأمان: لا هاتف ولا بريد ولا جدول ولا معرّف داخلي في الناتج العام؛ التصفية (مفعّل + ملف معتمد) داخل القاعدة لا في الكود.
-- الرجوع: drop function public.public_trainers(); drop function public.review_profile_request(uuid, boolean, text);
--   drop function public.submit_profile_request(text, text[], integer, text); drop table public.instructor_profile_requests;
--   alter table public.instructors drop column avatar_url, drop column profile_approved_at;
--   (ثم أعد instructors_guard إلى نسخة 20261104120000 وسياسة instructors_select_active للزائر).

-- ── ١) أعمدة الملف المعتمد ───────────────────────────────────

alter table public.instructors
  add column avatar_url text
    check (avatar_url is null or avatar_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/.+'),
  add column profile_approved_at timestamptz;

-- المدربون الحاليون بلا ملف معتمد: لا يظهر أحد للزائر قبل أن يكتب ملفه وتعتمده الإدارة.

-- ── ٢) طلبات تعديل الملف ─────────────────────────────────────

create table public.instructor_profile_requests (
  id               uuid primary key default gen_random_uuid(),
  instructor_id    uuid not null references public.instructors (id) on delete cascade,
  bio              text not null check (char_length(btrim(bio)) between 40 and 800),
  specialties      text[] not null
    check (cardinality(specialties) between 1 and 6),
  years_experience integer not null check (years_experience between 0 and 60),
  avatar_url       text
    check (avatar_url is null or avatar_url ~ '^https://res\.cloudinary\.com/[A-Za-z0-9_-]+/image/upload/.+'),
  status           text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_feedback   text check (admin_feedback is null or char_length(btrim(admin_feedback)) between 5 and 1000),
  reviewed_by      uuid references public.user_profiles (id) on delete set null,
  reviewed_at      timestamptz,
  created_at       timestamptz not null default now()
);

-- طلب معلّق واحد لكل مدرب: إعادة الإرسال تحدّثه.
create unique index instructor_profile_requests_one_pending
  on public.instructor_profile_requests (instructor_id) where status = 'pending';
create index instructor_profile_requests_status_idx
  on public.instructor_profile_requests (status, created_at desc);

alter table public.instructor_profile_requests enable row level security;

create policy profile_requests_select_own on public.instructor_profile_requests
  for select to authenticated using (instructor_id = public.my_instructor_id());
create policy profile_requests_select_admin on public.instructor_profile_requests
  for select to authenticated using (public.has_permission('canManageInstructors'));
-- لا سياسات كتابة: الإرسال والمراجعة عبر الدالتين أدناه فقط.

-- ── ٣) الحارس: الملف المعتمد لا يُعدَّل إلا بمراجعة الإدارة ──────

create or replace function public.instructors_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    if not public.has_permission('canManageInstructors') then
      if new.status is distinct from old.status or new.user_id is distinct from old.user_id
         or new.pipeline_exempt is distinct from old.pipeline_exempt then
        raise exception 'حالة المدرب تُعدَّل من الإدارة فقط' using errcode = '42501';
      end if;
      if new.display_name is distinct from old.display_name
         or new.bio is distinct from old.bio
         or new.specialties is distinct from old.specialties
         or new.years_experience is distinct from old.years_experience
         or new.avatar_url is distinct from old.avatar_url
         or new.profile_approved_at is distinct from old.profile_approved_at then
        raise exception 'الملف العام يُعتمد من الإدارة: أرسل طلب تعديل' using errcode = '42501';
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

-- ── ٤) إرسال الطلب (المدرب) ─────────────────────────────────

create or replace function public.submit_profile_request(
  p_bio text,
  p_specialties text[],
  p_years integer,
  p_avatar_url text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  ins public.instructors;
  v_specs text[];
  v_id uuid;
  v_admin record;
begin
  select * into ins from public.instructors where user_id = auth.uid();
  if not found then
    raise exception 'للمدربين فقط' using errcode = '42501';
  end if;

  -- تنظيف التخصصات: إزالة الفراغات والمكرر والفارغ.
  select coalesce(array_agg(s order by o), '{}') into v_specs
  from (
    select s, min(o) as o
    from (select btrim(x) as s, o from unnest(coalesce(p_specialties, '{}')) with ordinality as u(x, o)) q
    where s <> ''
    group by s
  ) d;

  if cardinality(v_specs) < 1 or cardinality(v_specs) > 6 then
    raise exception 'اذكر من تخصص واحد إلى ستة' using errcode = '23514';
  end if;
  if exists (select 1 from unnest(v_specs) s where char_length(s) not between 2 and 40) then
    raise exception 'كل تخصص بين حرفين و40 حرفًا' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_bio, ''))) not between 40 and 800 then
    raise exception 'النبذة بين 40 و800 حرف' using errcode = '23514';
  end if;
  -- الصورة مطلوبة لأول ملف (يكفي وجود معتمدة سابقًا).
  if p_avatar_url is null and ins.avatar_url is null then
    raise exception 'الصورة الشخصية مطلوبة في أول ملف' using errcode = '23514';
  end if;

  update public.instructor_profile_requests
     set bio = btrim(p_bio), specialties = v_specs, years_experience = p_years,
         avatar_url = p_avatar_url, created_at = now()
   where instructor_id = ins.id and status = 'pending'
  returning id into v_id;

  if v_id is null then
    insert into public.instructor_profile_requests (instructor_id, bio, specialties, years_experience, avatar_url)
    values (ins.id, btrim(p_bio), v_specs, p_years, p_avatar_url)
    returning id into v_id;

    for v_admin in
      select p.id from public.user_profiles p
      left join public.admin_roles r on r.id = p.admin_role_id
      where p.archived_at is null and p.suspended_at is null
        and (p.role = 'super_admin' or 'canManageInstructors' = any (coalesce(r.permissions, '{}')))
    loop
      insert into public.notifications (recipient_id, title, message, link)
      values (v_admin.id, 'طلب مراجعة ملف مدرب',
              'أرسل ' || ins.display_name || ' ملفه العام للمراجعة.', '/admin/instructors');
    end loop;
  end if;
  return v_id;
end;
$$;

-- ── ٥) المراجعة (الإدارة) ───────────────────────────────────

create or replace function public.review_profile_request(
  p_request uuid,
  p_approve boolean,
  p_feedback text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  r public.instructor_profile_requests;
  ins public.instructors;
  v_fb text := nullif(btrim(coalesce(p_feedback, '')), '');
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;
  select * into r from public.instructor_profile_requests where id = p_request for update;
  if not found or r.status <> 'pending' then
    raise exception 'الطلب غير موجود أو سبقت مراجعته' using errcode = '23514';
  end if;
  select * into ins from public.instructors where id = r.instructor_id;

  if p_approve then
    update public.instructors
       set bio = r.bio, specialties = r.specialties, years_experience = r.years_experience,
           avatar_url = coalesce(r.avatar_url, avatar_url), profile_approved_at = now()
     where id = r.instructor_id;
  elsif v_fb is null or char_length(v_fb) < 5 then
    raise exception 'اكتب سبب الرفض ليعدّل المدرب ملفه' using errcode = '23514';
  end if;

  update public.instructor_profile_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         admin_feedback = v_fb, reviewed_by = auth.uid(), reviewed_at = now()
   where id = r.id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), case when p_approve then 'approve_profile' else 'reject_profile' end,
          'instructor', r.instructor_id::text, jsonb_build_object('request', r.id));

  insert into public.notifications (recipient_id, title, message, link)
  values (ins.user_id,
          case when p_approve then 'اعتُمد ملفك العام' else 'ملفك العام يحتاج تعديلًا' end,
          case when p_approve then 'يظهر ملفك الآن لزوار رائد.'
               else 'ملاحظة الإدارة: ' || v_fb end,
          '/instructor/profile');
end;
$$;

-- ── ٦) القراءة العامة: حقول آمنة فقط ─────────────────────────

create or replace function public.public_trainers()
returns table (
  display_name     text,
  bio              text,
  specialties      text[],
  years_experience integer,
  avatar_url       text,
  domains          text[]
)
language sql stable security definer set search_path = public as $$
  select i.display_name, i.bio, i.specialties, i.years_experience, i.avatar_url,
         coalesce((
           select array_agg(distinct a.domain::text order by a.domain::text)
           from public.trainer_accreditations a
           where a.instructor_id = i.id and a.status = 'approved'
         ), '{}')
  from public.instructors i
  where i.status = 'active' and i.profile_approved_at is not null
    and i.bio is not null and i.avatar_url is not null
  order by i.profile_approved_at, i.display_name;
$$;

-- الزائر لا يقرأ جدول المدربين مباشرة؛ المسجَّلون يرون المفعّلين (اسم مدرب طفلهم في الجلسات).
drop policy instructors_select_active on public.instructors;
create policy instructors_select_active on public.instructors
  for select to authenticated using (status = 'active');
revoke select on public.instructors from anon;

revoke execute on function public.submit_profile_request(text, text[], integer, text) from public, anon;
grant execute on function public.submit_profile_request(text, text[], integer, text) to authenticated;
revoke execute on function public.review_profile_request(uuid, boolean, text) from public, anon;
grant execute on function public.review_profile_request(uuid, boolean, text) to authenticated;
revoke execute on function public.public_trainers() from public;
grant execute on function public.public_trainers() to anon, authenticated;
