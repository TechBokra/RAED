-- ═══════════════════════════════════════════════════════════════
-- الهوية والأطفال والتدقيق والإعدادات والإشعارات — الأساس
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: الجداول التي تقوم عليها بقية المنصة، مع حارس RLS لكل جدول.
--
-- قواعد (AI-BRIEF 2.5):
--   • الحارس الحقيقي هنا في قاعدة البيانات لا في الكود.
--   • الدور لا يُؤخذ أبدًا من بيانات يكتبها المستخدم (raw_user_meta_data).
--     كل حساب جديد = ولي أمر. حسابات الطلاب والمدربين والإدارة تُنشأ/تُرقّى
--     من الخادم (service role) أو من إداري مخوَّل.
--   • الطفل لا بريد له: حسابه مولَّد من الخادم، وولي الأمر هو المسؤول عنه.
--
-- الترتيب: أول ملف. يعتمد على مخطط `auth` الخاص بـSupabase.
--
-- التحقق: `bash supabase/tests/run.sh` (يشغّل الاختبارات على Postgres محلي).
-- الرجوع: مشروع جديد بلا بيانات؛ يُحذف المشروع أو تُسقَط الجداول بالعكس.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الأنواع ─────────────────────────────────────────────────

create type public.user_role as enum (
  'guardian',            -- ولي أمر (الافتراضي لأي تسجيل)
  'student',             -- حساب طفل تابع (يُنشأ من الخادم فقط)
  'instructor',          -- مدرب
  'general_supervisor',  -- إداري بصلاحيات من admin_roles
  'super_admin'          -- مدير عام
);

-- ── ٢) الأدوار الإدارية ───────────────────────────────────────

create table public.admin_roles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 40),
  permissions text[] not null default '{}',
  is_default  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid,
  constraint admin_roles_permissions_allowed check (
    permissions <@ array[
      'canManageUsers', 'canManageInstructors', 'canManageEnrollments',
      'canConfirmPayments', 'canManageContent', 'canReviewQuality',
      'canManageSettings', 'canViewReports', 'canManageIncidents'
    ]::text[]
  )
);

-- ── ٣) الملفات الشخصية ───────────────────────────────────────

create table public.user_profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text not null check (char_length(btrim(full_name)) between 1 and 120),
  role              public.user_role not null default 'guardian',
  phone             text check (phone is null or char_length(phone) between 6 and 20),
  avatar_url        text,
  admin_role_id     uuid references public.admin_roles (id) on delete set null,
  suspended_at      timestamptz,
  suspension_reason text,
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index user_profiles_role_idx on public.user_profiles (role);

-- ── ٤) الأطفال ────────────────────────────────────────────────
-- تاريخ الميلاد إلزامي: منه تُحسب الفئة العمرية (٦–٩ …) ولا يختارها المستخدم.
-- لا نجمع هاتفًا ولا عنوانًا ولا مدرسة للطفل (AI-BRIEF 3.1).

create table public.child_profiles (
  id                 uuid primary key default gen_random_uuid(),
  guardian_id        uuid not null references public.user_profiles (id) on delete cascade,
  full_name          text not null check (char_length(btrim(full_name)) between 1 and 120),
  birth_date         date not null check (
                       birth_date <= current_date
                       and birth_date > date '1990-01-01'
                     ),
  gender             text check (gender is null or gender in ('male', 'female')),
  avatar_url         text,
  -- حساب الدخول المستقل للطفل (دوره student). يُنشأ من الخادم.
  account_profile_id uuid unique references public.user_profiles (id) on delete set null,
  archived_at        timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index child_profiles_guardian_idx on public.child_profiles (guardian_id);

-- ── ٥) سجل التدقيق ────────────────────────────────────────────

create table public.audit_logs (
  id         uuid primary key default gen_random_uuid(),
  actor_id   uuid references public.user_profiles (id) on delete set null,
  action     text not null check (char_length(action) between 1 and 80),
  entity     text not null check (char_length(entity) between 1 and 80),
  entity_id  text,
  details    jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_entity_idx on public.audit_logs (entity, entity_id);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- ── ٦) إعدادات الموقع ─────────────────────────────────────────
-- القيم التجارية (رقم المحفظة، مدة الاحتفاظ بالتسجيل …) تُقرأ من هنا لا من الكود.
-- `is_public` = true يعني يظهر للزائر؛ غير ذلك للإداريين فقط.

create table public.site_settings (
  key        text primary key check (key ~ '^[a-zA-Z][a-zA-Z0-9_.-]{0,79}$'),
  value      jsonb not null,
  is_public  boolean not null default false,
  updated_by uuid references public.user_profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ── ٧) الإشعارات ──────────────────────────────────────────────

create table public.notifications (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.user_profiles (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 200),
  message      text not null check (char_length(btrim(message)) between 1 and 2000),
  link         text check (link is null or link ~ '^/'),
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);

create index notifications_recipient_idx
  on public.notifications (recipient_id, created_at desc);

-- ── ٨) دوال الصلاحيات ─────────────────────────────────────────
-- security definer + search_path ثابت: تُستدعى داخل سياسات RLS بلا تكرار لا نهائي.

create or replace function public.is_super_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = auth.uid()
      and p.role = 'super_admin'
      and p.archived_at is null and p.suspended_at is null
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.user_profiles p
    where p.id = auth.uid()
      and p.role in ('general_supervisor', 'super_admin')
      and p.archived_at is null and p.suspended_at is null
  );
$$;

-- المدير العام يملك كل الصلاحيات؛ الإداري يملك ما في دوره فقط.
create or replace function public.has_permission(perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1
    from public.user_profiles p
    left join public.admin_roles r on r.id = p.admin_role_id
    where p.id = auth.uid()
      and p.archived_at is null and p.suspended_at is null
      and (
        p.role = 'super_admin'
        or (p.role = 'general_supervisor' and perm = any (coalesce(r.permissions, '{}')))
      )
  );
$$;

-- ── ٩) إنشاء الملف الشخصي عند التسجيل ─────────────────────────
-- ⚠️ الدور دائمًا guardian. لا نقرأ الدور من raw_user_meta_data أبدًا:
--    هذه بيانات يكتبها المستخدم، وأي دور منها = ثغرة تصعيد صلاحيات.

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  display_name text;
begin
  display_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  if display_name is null then
    display_name := coalesce(nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'مستخدم');
  end if;

  insert into public.user_profiles (id, full_name, role)
  values (new.id, left(display_name, 120), 'guardian');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ── ١٠) حراس الأعمدة (مُشغِّلات) ──────────────────────────────
-- RLS تتحكم في الصف كله لا في عمود بعينه، فالأعمدة الحساسة تُحرس بمُشغِّل.
-- نداء الخادم (service role / اتصال مباشر) لا يحمل auth.uid()، فيمرّ.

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
     or new.archived_at is distinct from old.archived_at then

    if not public.has_permission('canManageUsers') then
      raise exception 'ليس لديك صلاحية تعديل الدور أو حالة الحساب' using errcode = '42501';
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

create trigger user_profiles_guard_trg
  before update on public.user_profiles
  for each row execute function public.user_profiles_guard();

create or replace function public.child_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  guardian_role public.user_role;
  account_role  public.user_role;
begin
  new.updated_at := now();

  select role into guardian_role from public.user_profiles where id = new.guardian_id;
  if guardian_role is distinct from 'guardian' then
    raise exception 'صاحب ملف الطفل يجب أن يكون ولي أمر' using errcode = '23514';
  end if;

  if new.account_profile_id is not null then
    select role into account_role from public.user_profiles where id = new.account_profile_id;
    if account_role is distinct from 'student' then
      raise exception 'حساب الطفل يجب أن يكون بدور student' using errcode = '23514';
    end if;
  end if;

  -- ولي الأمر لا يغيّر ربط الحساب من المتصفح: هذا من الخادم فقط.
  if tg_op = 'UPDATE' and auth.uid() is not null
     and new.account_profile_id is distinct from old.account_profile_id
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null
     and new.account_profile_id is not null
     and not public.has_permission('canManageUsers') then
    raise exception 'ربط حساب الطفل يتم من الخادم فقط' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger child_profiles_guard_trg
  before insert or update on public.child_profiles
  for each row execute function public.child_profiles_guard();

-- الإشعار: المستلم يغيّر read_at فقط.
create or replace function public.notifications_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and (
       new.recipient_id is distinct from old.recipient_id
       or new.title is distinct from old.title
       or new.message is distinct from old.message
       or new.link is distinct from old.link
       or new.created_at is distinct from old.created_at) then
    raise exception 'يمكن تعديل حالة القراءة فقط' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger notifications_guard_trg
  before update on public.notifications
  for each row execute function public.notifications_guard();

-- ── ١١) RLS ───────────────────────────────────────────────────

alter table public.admin_roles    enable row level security;
alter table public.user_profiles  enable row level security;
alter table public.child_profiles enable row level security;
alter table public.audit_logs     enable row level security;
alter table public.site_settings  enable row level security;
alter table public.notifications  enable row level security;

-- admin_roles: الإداريون يقرؤون، والمدير العام وحده يكتب.
create policy admin_roles_select on public.admin_roles
  for select to authenticated using (public.is_admin());
create policy admin_roles_write on public.admin_roles
  for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- user_profiles
create policy user_profiles_select_own on public.user_profiles
  for select to authenticated using (id = auth.uid());
create policy user_profiles_select_admin on public.user_profiles
  for select to authenticated using (public.is_admin());
create policy user_profiles_select_child_account on public.user_profiles
  for select to authenticated using (
    exists (
      select 1 from public.child_profiles c
      where c.account_profile_id = user_profiles.id and c.guardian_id = auth.uid()
    )
  );
create policy user_profiles_update_own on public.user_profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy user_profiles_update_admin on public.user_profiles
  for update to authenticated
  using (public.has_permission('canManageUsers'))
  with check (public.has_permission('canManageUsers'));
-- لا INSERT ولا DELETE من العميل: الإنشاء بمُشغِّل التسجيل، والحذف بسلسلة auth.users.

-- child_profiles
create policy child_profiles_select_guardian on public.child_profiles
  for select to authenticated using (guardian_id = auth.uid());
create policy child_profiles_select_self on public.child_profiles
  for select to authenticated using (account_profile_id = auth.uid());
create policy child_profiles_select_admin on public.child_profiles
  for select to authenticated using (public.is_admin());
create policy child_profiles_insert_guardian on public.child_profiles
  for insert to authenticated with check (guardian_id = auth.uid());
create policy child_profiles_update_guardian on public.child_profiles
  for update to authenticated
  using (guardian_id = auth.uid()) with check (guardian_id = auth.uid());
-- لا DELETE: الأرشفة (archived_at) تحفظ السجل المالي والتقارير.

-- audit_logs: قراءة للإداريين المخوَّلين؛ الكتابة من الخادم فقط (لا سياسة insert).
create policy audit_logs_select on public.audit_logs
  for select to authenticated using (public.has_permission('canViewReports'));

-- site_settings
create policy site_settings_select_public on public.site_settings
  for select to anon, authenticated using (is_public);
create policy site_settings_select_admin on public.site_settings
  for select to authenticated using (public.is_admin());
create policy site_settings_write on public.site_settings
  for all to authenticated
  using (public.has_permission('canManageSettings'))
  with check (public.has_permission('canManageSettings'));

-- notifications: المستلم يقرأ ويعلّم مقروءًا؛ الإنشاء من الخادم فقط.
create policy notifications_select_own on public.notifications
  for select to authenticated using (recipient_id = auth.uid());
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
