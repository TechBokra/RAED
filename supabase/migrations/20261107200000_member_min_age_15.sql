-- الغرض: رفع الحد الأدنى للتسجيل الذاتي لحساب «مستخدم» من 13 إلى 15 سنة.
-- الفكرة: قراءة اللائحة التنفيذية لقانون 151/2020 (المادة 15) توحي بموافقة الولي المسبقة لمن دون 15،
--          فمن عمره 13–14 يضيفه ولي أمره كحساب تابع. الحد الأعلى 18 كما هو. قرار المالك (7 نوفمبر 2026).
-- الأثر: دالتان فقط (إنشاء الملف عند التسجيل، وفحص كود الربط). لا مستخدمين دون 15 في الإنتاج وقت التطبيق.
-- الرجوع (يدويًا): أعد الدالتين من 20261104090100_member_accounts.sql بنطاق 13–18.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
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

create or replace function public.resolve_member_link_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid     uuid := auth.uid();
  norm    text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  rec     public.member_link_codes;
  mp      public.user_profiles;
  fails   int;
  hit     boolean;
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = uid and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الربط لولي الأمر فقط' using errcode = '42501';
  end if;

  select count(*) into fails from public.link_code_attempts
   where guardian_id = uid and attempted_at > now() - interval '1 hour';
  if fails >= 8 then
    return jsonb_build_object('status', 'throttled');
  end if;

  select * into rec from public.member_link_codes where code = norm and used_at is null;
  hit := found;
  if not hit or rec.expires_at < now() then
    insert into public.link_code_attempts (guardian_id) values (uid);
    return jsonb_build_object('status', case when hit then 'expired' else 'invalid' end);
  end if;

  select * into mp from public.user_profiles where id = rec.member_id;
  if mp.id is null or mp.role <> 'member' or mp.archived_at is not null
     or mp.suspended_at is not null or mp.birth_date is null
     or date_part('year', age(current_date, mp.birth_date)) not between 15 and 18 then
    insert into public.link_code_attempts (guardian_id) values (uid);
    return jsonb_build_object('status', 'invalid');
  end if;

  if exists (select 1 from public.child_profiles c where c.account_profile_id = mp.id and c.archived_at is null) then
    return jsonb_build_object('status', 'already_linked');
  end if;

  return jsonb_build_object(
    'status', 'ok',
    'code_id', rec.id,
    'member_id', mp.id,
    'member_name', mp.full_name,
    'birth_date', mp.birth_date,
    'age', date_part('year', age(current_date, mp.birth_date))::int
  );
end;
$$;
