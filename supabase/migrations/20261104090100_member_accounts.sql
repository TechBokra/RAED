-- ═══════════════════════════════════════════════════════════════
-- حساب «مستخدم» (13–18 سنة) وربطه بولي أمر بكود
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: السماح لمن عمره 13–18 سنة بإنشاء حسابه بنفسه (دور member)، دون أن يكسر ذلك قاعدة
--   «المسؤول عن الطفل هو ولي الأمر»: كل ما يخص الاشتراك والدفع والمتابعة والتقارير يبقى عند ولي الأمر.
--
-- الفكرة:
--   ١) التسجيل: المُشغِّل handle_new_user يعطي دور member فقط إذا جاء signup_kind = 'member' مع تاريخ
--      ميلاد عمره 13–18. هذا الاستثناء الوحيد من قاعدة «لا دور من بيانات المستخدم»، وهو آمن لأن member
--      أقل صلاحية من guardian (لا أطفال له ولا اشتراكات ولا إدارة). أي قيمة أخرى = guardian كالمعتاد.
--   ٢) الربط: المستخدم يولّد كودًا قصيرًا (8 رموز، صالح 7 أيام) ويعطيه لولي أمره. ولي الأمر (دوره guardian)
--      يعاين اسم صاحب الكود وعمره ثم يؤكد؛ عندها يُنشأ ملف طفل (guardian_id = ولي الأمر،
--      account_profile_id = المستخدم). من تلك اللحظة تعمل كل المنظومة القائمة كما هي: ولي الأمر يشترك
--      ويدفع ويتابع التقدّم والتقارير والرسائل، والمستخدم يرى لوحته (التحديات والرسالة والتقدّم).
--   ٣) الحماية: محاولات الكود الخاطئة تُحسب (8 في الساعة لكل ولي أمر) ثم يُرفض مؤقتًا؛ الكود يُستعمل مرة
--      واحدة؛ الربط يتم داخل دالة واحدة لا من المتصفح؛ تاريخ الميلاد لا يغيّره صاحبه.
--
-- الدوال تُرجع jsonb بحالة (status) بدل رفع استثناء عند الكود الخاطئ: الاستثناء يتراجع معه تسجيل
--   المحاولة فيبطل العدّ.
--
-- الترتيب: بعد 20261104090000 (قيمة enum). يعتمد على الهوية والإشعارات والتدقيق.
-- التحقق: supabase/tests/member_accounts.test.sql
-- الرجوع (يدويًا): drop function public.create_member_link_code(), public.preview_member_link(text),
--   public.redeem_member_link(text); drop table public.link_code_attempts, public.member_link_codes;
--   ثم إعادة تعريف handle_new_user وuser_profiles_guard وchild_profiles_guard من 20261103010000؛
--   alter table public.user_profiles drop column birth_date.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) تاريخ ميلاد المستخدم ───────────────────────────────────
-- يُكتب مرة واحدة عند التسجيل (من المُشغِّل). منه يُحسب العمر ويُنسخ لملف الطفل عند الربط.

alter table public.user_profiles
  add column birth_date date check (birth_date is null or (birth_date <= current_date and birth_date > date '1990-01-01'));

-- ── ٢) إنشاء الملف الشخصي عند التسجيل ─────────────────────────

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

  -- «مستخدم»: فقط بتاريخ ميلاد صالح عمره 13–18. غير ذلك يبقى guardian (الأقل ضررًا، والخادم يتحقق قبلها).
  if want_member then
    begin
      bd := (new.raw_user_meta_data ->> 'birth_date')::date;
    exception when others then
      bd := null;
    end;
    if bd is not null
       and bd <= current_date and bd > date '1990-01-01'
       and date_part('year', age(current_date, bd)) between 13 and 18 then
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

-- ── ٣) حراس الأعمدة ───────────────────────────────────────────

create or replace function public.user_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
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
    if (new.role in ('general_supervisor', 'super_admin') and new.role is distinct from old.role)
       and not public.is_super_admin() then
      raise exception 'منح الأدوار الإدارية للمدير العام فقط' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- ملف الطفل: حساب الدخول طالب (يُنشأ من الخادم) أو مستخدم (يربطه ولي أمره بكود).
-- ربط حساب بملف طفل يتم من الخادم أو من دالة الربط فقط (علَم محلي للمعاملة تضبطه الدالة).
create or replace function public.child_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  guardian_role public.user_role;
  account_role  public.user_role;
  link_ok       boolean := coalesce(current_setting('raed.member_link', true), '') = 'on';
begin
  new.updated_at := now();

  select role into guardian_role from public.user_profiles where id = new.guardian_id;
  if guardian_role is distinct from 'guardian' then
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

  return new;
end;
$$;

-- ── ٤) أكواد الربط ────────────────────────────────────────────

create table public.member_link_codes (
  id         uuid primary key default gen_random_uuid(),
  member_id  uuid not null references public.user_profiles (id) on delete cascade,
  code       text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  expires_at timestamptz not null,
  used_at    timestamptz,
  used_by    uuid references public.user_profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index member_link_codes_member_idx on public.member_link_codes (member_id);

-- محاولات ولي الأمر الفاشلة (للحدّ من التخمين).
create table public.link_code_attempts (
  id           uuid primary key default gen_random_uuid(),
  guardian_id  uuid not null references public.user_profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index link_code_attempts_guardian_idx on public.link_code_attempts (guardian_id, attempted_at desc);

alter table public.member_link_codes enable row level security;
alter table public.link_code_attempts enable row level security;

-- صاحب الكود يقرأ أكواده، والإدارة المخوَّلة تقرأ. لا كتابة من العميل: الدوال وحدها.
create policy member_link_codes_select_own on public.member_link_codes
  for select to authenticated using (member_id = auth.uid());
create policy member_link_codes_select_staff on public.member_link_codes
  for select to authenticated using (public.has_permission('canManageUsers'));
-- link_code_attempts: بلا سياسات = لا وصول من العميل.

-- ── ٥) الدوال ─────────────────────────────────────────────────

-- يولّد كودًا جديدًا للمستخدم الحالي ويُبطل ما سبقه (غير المستعمل).
create or replace function public.create_member_link_code()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid       uuid := auth.uid();
  alphabet  constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes     bytea;
  new_code  text;
  attempts  int := 0;
  expires   timestamptz := now() + interval '7 days';
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = uid and p.role = 'member' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الكود لحساب «مستخدم» فقط' using errcode = '42501';
  end if;

  if exists (select 1 from public.child_profiles c where c.account_profile_id = uid and c.archived_at is null) then
    raise exception 'حسابك مرتبط بولي أمر بالفعل' using errcode = '23514';
  end if;

  delete from public.member_link_codes where member_id = uid and used_at is null;

  loop
    bytes := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    new_code := '';
    for i in 0..7 loop
      new_code := new_code || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
    end loop;
    begin
      insert into public.member_link_codes (member_id, code, expires_at) values (uid, new_code, expires);
      exit;
    exception when unique_violation then
      attempts := attempts + 1;
      if attempts > 5 then raise; end if;
    end;
  end loop;

  return jsonb_build_object('code', new_code, 'expires_at', expires);
end;
$$;

-- منطق مشترك للمعاينة والربط: يُرجع صف الكود الصالح أو سببًا. الحدّ يُحسب هنا.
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
     or date_part('year', age(current_date, mp.birth_date)) not between 13 and 18 then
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

-- معاينة: ولي الأمر يرى الاسم والعمر قبل التأكيد (لا شيء يُكتب سوى عدّاد الفشل).
create or replace function public.preview_member_link(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r jsonb := public.resolve_member_link_code(p_code);
begin
  if r ->> 'status' <> 'ok' then
    return jsonb_build_object('status', r ->> 'status');
  end if;
  return jsonb_build_object('status', 'ok', 'member_name', r ->> 'member_name', 'age', (r ->> 'age')::int);
end;
$$;

-- تأكيد الربط: ينشئ ملف الطفل لحساب المستخدم تحت ولي الأمر ويستهلك الكود.
create or replace function public.redeem_member_link(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid      uuid := auth.uid();
  r        jsonb := public.resolve_member_link_code(p_code);
  child_id uuid;
begin
  if r ->> 'status' <> 'ok' then
    return jsonb_build_object('status', r ->> 'status');
  end if;

  perform set_config('raed.member_link', 'on', true);
  insert into public.child_profiles (guardian_id, full_name, birth_date, account_profile_id)
  values (uid, r ->> 'member_name', (r ->> 'birth_date')::date, (r ->> 'member_id')::uuid)
  returning id into child_id;
  perform set_config('raed.member_link', 'off', true);

  update public.member_link_codes
     set used_at = now(), used_by = uid
   where id = (r ->> 'code_id')::uuid;

  insert into public.notifications (recipient_id, title, message, link)
  values ((r ->> 'member_id')::uuid, 'تم ربط حسابك بولي أمرك',
          'يستطيع ولي أمرك الآن الاشتراك في البرنامج ومتابعة تقدّمك. ابدأ من لوحتك.', '/student');

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (uid, 'member_linked', 'child_profile', child_id::text,
          jsonb_build_object('member_id', r ->> 'member_id'));

  return jsonb_build_object('status', 'ok', 'child_id', child_id);
end;
$$;

revoke execute on function public.create_member_link_code() from public, anon;
revoke execute on function public.resolve_member_link_code(text) from public, anon, authenticated;
revoke execute on function public.preview_member_link(text) from public, anon;
revoke execute on function public.redeem_member_link(text) from public, anon;
grant execute on function public.create_member_link_code() to authenticated;
grant execute on function public.preview_member_link(text) to authenticated;
grant execute on function public.redeem_member_link(text) to authenticated;
