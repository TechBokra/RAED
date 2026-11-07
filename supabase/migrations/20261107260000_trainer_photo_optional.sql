-- ═══════════════════════════════════════════════════════════════
-- صورة المدرب اختيارية: بلا صورة يظهر أفاتار رائد، والصورة الحقيقية بموافقة الإدارة
-- ═══════════════════════════════════════════════════════════════
-- الغرض: ألا تمنع الصورة ظهور ملف مدرب معتمد؛ قرار المالك (7 نوفمبر): صورة حقيقية اختيارية بموافقة الإدارة، وإلا أفاتار رائد.
-- الفكرة: تُلغى شرطيّة الصورة في submit_profile_request وفي public_trainers. المراجعة قائمة كما هي: أي صورة جديدة تمرّ
--          بطلب ملف تراجعه الإدارة (review_profile_request) ولا تظهر قبل الاعتماد.
-- الأثر: دالتان فقط (تغيير شرط). لا تغيير على البيانات. الواجهة تعرض أفاتار رائد عند غياب الصورة.
-- الرجوع: أعد الدالتين من 20261107140000_trainer_profiles.sql.
-- التحقق: supabase/tests/trainer_profiles.test.sql
-- ═══════════════════════════════════════════════════════════════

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
  -- الصورة اختيارية (قرار المالك): بلا صورة يظهر أفاتار رائد، والصورة الحقيقية تمر بمراجعة الإدارة.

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
    and i.bio is not null
  order by i.profile_approved_at, i.display_name;
$$;

revoke execute on function public.submit_profile_request(text, text[], integer, text) from public, anon;
grant execute on function public.submit_profile_request(text, text[], integer, text) to authenticated;
