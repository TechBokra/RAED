-- ═══════════════════════════════════════════════════════════════
-- طلبات انضمام المدربين
-- ═══════════════════════════════════════════════════════════════
-- الغرض: الزائر يقدّم طلب انضمام كمدرب (نموذج التقديم الإلكتروني المعتمد) دون حساب،
--   والإدارة تراجعه، وعند القبول يُنشأ حساب المدرب (دور instructor، حالة pending_training) ذريًا.
-- القيود: لا إدراج مباشر في الجدول؛ الزائر يمرّ عبر submit_join_request فقط (تحقق كامل + منع تكرار الطلب المفتوح).
--   القراءة والتعديل لمن يملك canManageInstructors. القبول يحتاج canManageUsers وcanManageInstructors معًا.
-- الترتيب: بعد 20261103120000. الرجوع: drop function public.admin_accept_join_request(uuid, uuid);
--   drop function public.admin_review_join_request(uuid, text, text); drop function public.submit_join_request(...); drop table public.join_requests;
-- ═══════════════════════════════════════════════════════════════

create table public.join_requests (
  id                     uuid primary key default gen_random_uuid(),
  full_name              text not null check (char_length(btrim(full_name)) between 2 and 120),
  -- أرقام فقط بصيغة دولية بلا + (مثل 201012345678) لتُستعمل مباشرة في روابط واتساب.
  phone                  text not null check (phone ~ '^[0-9]{10,15}$'),
  email                  text not null check (
                           email = lower(btrim(email)) and char_length(email) <= 254
                           and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  city                   text not null check (char_length(btrim(city)) between 2 and 80),
  birth_date             date not null,
  gender                 text check (gender is null or gender in ('male', 'female')),
  degree                 text not null check (degree in ('bachelor', 'master', 'doctorate')),
  major                  text not null check (char_length(btrim(major)) between 2 and 120),
  university             text not null check (char_length(btrim(university)) between 2 and 120),
  graduation_year        integer not null check (graduation_year between 1960 and 2100),
  has_experience         boolean not null,
  experience_years       integer check (experience_years is null or experience_years between 0 and 60),
  experience_description text check (experience_description is null or char_length(experience_description) <= 1500),
  experience_age_bands   public.age_band[] not null default '{}',
  domains                public.content_domain[] not null check (cardinality(domains) >= 1),
  preferred_age_bands    public.age_band[] not null check (cardinality(preferred_age_bands) >= 1),
  tech_skills            text[] not null default '{}'
                         check (tech_skills <@ array['video_calls', 'interactive_tools', 'equipment']),
  signature_name         text not null check (char_length(btrim(signature_name)) between 2 and 120),
  status                 text not null default 'new' check (status in ('new', 'reviewing', 'accepted', 'rejected')),
  review_note            text check (review_note is null or char_length(review_note) <= 500),
  reviewed_by            uuid references public.user_profiles (id) on delete set null,
  reviewed_at            timestamptz,
  user_id                uuid references public.user_profiles (id) on delete set null,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  check (not has_experience or experience_years is not null),
  check (status not in ('accepted', 'rejected') or reviewed_at is not null)
);

-- طلب مفتوح واحد لكل بريد ولكل هاتف (يمنع الإغراق والتكرار).
create unique index join_requests_open_email_uq on public.join_requests (email)
  where status in ('new', 'reviewing');
create unique index join_requests_open_phone_uq on public.join_requests (phone)
  where status in ('new', 'reviewing');
create index join_requests_status_idx on public.join_requests (status, created_at desc);
create index join_requests_reviewed_by_idx on public.join_requests (reviewed_by);
create index join_requests_user_idx on public.join_requests (user_id);

create trigger join_requests_touch before update on public.join_requests
  for each row execute function public.touch_updated_at();

alter table public.join_requests enable row level security;

create policy join_requests_select_staff on public.join_requests
  for select to authenticated using (public.has_permission('canManageInstructors'));
create policy join_requests_update_staff on public.join_requests
  for update to authenticated
  using (public.has_permission('canManageInstructors'))
  with check (public.has_permission('canManageInstructors'));

-- ── تقديم الطلب (للزائر) ───────────────────────────────────────

create or replace function public.submit_join_request(
  p_full_name text, p_phone text, p_email text, p_city text, p_birth_date date, p_gender text,
  p_degree text, p_major text, p_university text, p_graduation_year integer,
  p_has_experience boolean, p_experience_years integer, p_experience_description text,
  p_experience_age_bands public.age_band[], p_domains public.content_domain[],
  p_preferred_age_bands public.age_band[], p_tech_skills text[], p_signature_name text,
  p_confirmed boolean
)
returns void language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  email_clean text := lower(btrim(coalesce(p_email, '')));
begin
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
      p_has_experience, p_experience_years, nullif(btrim(coalesce(p_experience_description, '')), ''),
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

revoke execute on function public.submit_join_request(
  text, text, text, text, date, text, text, text, text, integer, boolean, integer, text,
  public.age_band[], public.content_domain[], public.age_band[], text[], text, boolean
) from public;
grant execute on function public.submit_join_request(
  text, text, text, text, date, text, text, text, text, integer, boolean, integer, text,
  public.age_band[], public.content_domain[], public.age_band[], text[], text, boolean
) to anon, authenticated;

-- ── مراجعة الطلب (للإدارة) ─────────────────────────────────────

create or replace function public.admin_review_join_request(p_request uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canManageInstructors') then
    raise exception 'ليس لديك صلاحية مراجعة طلبات الانضمام' using errcode = '42501';
  end if;
  if p_status not in ('reviewing', 'rejected') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if p_status = 'rejected' and note_clean is null then
    raise exception 'اكتب سبب الرفض' using errcode = '23514';
  end if;

  select * into r from public.join_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('accepted', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  update public.join_requests
     set status = p_status, review_note = coalesce(note_clean, review_note),
         reviewed_by = auth.uid(),
         reviewed_at = case when p_status = 'rejected' then now() else reviewed_at end
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'join_request_' || p_status, 'join_requests', p_request::text, '{}'::jsonb);
end;
$$;

revoke execute on function public.admin_review_join_request(uuid, text, text) from public, anon;
grant execute on function public.admin_review_join_request(uuid, text, text) to authenticated;

-- ── قبول الطلب (حساب أُنشئ للتو من الخادم) ─────────────────────

create or replace function public.admin_accept_join_request(p_request uuid, p_user uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r record;
  target record;
  ins_id uuid;
begin
  if not (public.has_permission('canManageUsers') and public.has_permission('canManageInstructors')) then
    raise exception 'قبول المدرب يحتاج صلاحيتي المستخدمين والمدربين' using errcode = '42501';
  end if;

  select * into r from public.join_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('accepted', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  select * into target from public.user_profiles where id = p_user for update;
  if not found or target.role is distinct from 'guardian'
     or exists (select 1 from public.child_profiles where guardian_id = p_user)
     or exists (select 1 from public.enrollments where guardian_id = p_user) then
    raise exception 'الحساب غير صالح للترقية إلى مدرب' using errcode = '23514';
  end if;

  update public.user_profiles
     set role = 'instructor', phone = r.phone, full_name = left(r.full_name, 120)
   where id = p_user;
  insert into public.instructors (user_id, display_name, status, specialties, years_experience)
  values (p_user, left(r.full_name, 120), 'pending_training',
          (select coalesce(array_agg(d::text order by d::text), '{}') from unnest(r.domains) d),
          r.experience_years)
  returning id into ins_id;

  update public.join_requests
     set status = 'accepted', user_id = p_user, reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'join_request_accepted', 'join_requests', p_request::text,
          jsonb_build_object('instructor_id', ins_id));

  return ins_id;
end;
$$;

revoke execute on function public.admin_accept_join_request(uuid, uuid) from public, anon;
grant execute on function public.admin_accept_join_request(uuid, uuid) to authenticated;
