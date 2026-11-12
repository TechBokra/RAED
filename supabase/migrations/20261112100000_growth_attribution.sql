-- الغرض: قياس من أين يأتي أولياء الأمور (مصدر/وسيط/حملة) وكود دعوة صديق، ليعرف المالك أي قناة تستحق الإنفاق.
-- الفكرة: التسجيل يحمل وسوم الحملة في بيانات المستخدم الوصفية، ومُشغِّل بعد إنشاء الحساب يحفظها نظيفة في جدول واحد.
--   كود الدعوة يُنشأ لولي الأمر عند الطلب، ويُحتسب «مدعوًّا» كل حساب سجّل بكوده. لا مكافآت ولا وعود في هذه الطبقة.
-- الأمان: الجدولان بـRLS ولا وصول مباشر للعميل؛ القراءة المجمّعة للإدارة بدالة canViewReports (أعداد فقط، بلا هوية)،
--   وولي الأمر يرى كوده وعدد من سجّلوا به فقط. الوسوم تُنقّى في القاعدة (حروف صغيرة وأرقام و _ . - حتى 64) فلا يُخزَّن نص حر.
--   المُشغِّل لا يوقف التسجيل أبدًا (أي خطأ فيه يتحول إلى تحذير). الحذف يتتالى مع حذف الحساب.
-- الرجوع: drop trigger on_auth_user_created_attribution on auth.users;
--   drop function public.record_signup_attribution(), public.my_referral_summary(), public.admin_signup_sources(integer), public.attr_clean(text);
--   drop table public.signup_attributions, public.referral_codes;

-- ── ١) تنقية الوسوم ───────────────────────────────────────────
create or replace function public.attr_clean(p text)
returns text language sql immutable set search_path = public as $$
  select nullif(left(regexp_replace(lower(btrim(coalesce(p, ''))), '[^a-z0-9_.-]', '', 'g'), 64), '');
$$;

-- ── ٢) أكواد الدعوة ───────────────────────────────────────────
create table public.referral_codes (
  guardian_id uuid primary key references public.user_profiles (id) on delete cascade,
  code        text not null unique check (code ~ '^RAED-[A-HJ-NP-Z2-9]{6}$'),
  created_at  timestamptz not null default now()
);
alter table public.referral_codes enable row level security;
-- لا سياسات: القراءة والكتابة عبر الدوال أدناه فقط.

-- ── ٣) مصدر التسجيل (صف واحد لكل حساب) ───────────────────────
create table public.signup_attributions (
  user_id       uuid primary key references public.user_profiles (id) on delete cascade,
  source        text check (source is null or source = public.attr_clean(source)),
  medium        text check (medium is null or medium = public.attr_clean(medium)),
  campaign      text check (campaign is null or campaign = public.attr_clean(campaign)),
  referral_code text references public.referral_codes (code) on delete set null,
  created_at    timestamptz not null default now()
);
create index signup_attributions_referral_idx on public.signup_attributions (referral_code)
  where referral_code is not null;
create index signup_attributions_created_idx on public.signup_attributions (created_at);
alter table public.signup_attributions enable row level security;
-- لا سياسات: لا يقرأ العميل هذا الجدول مباشرة (الإدارة تقرأ مجمّعًا عبر admin_signup_sources).

-- ── ٤) مُشغِّل التقاط المصدر عند إنشاء الحساب ───────────────
-- يعمل بعد on_auth_user_created (الترتيب الأبجدي) فيكون صف user_profiles موجودًا.
create or replace function public.record_signup_attribution()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_source   text := public.attr_clean(new.raw_user_meta_data ->> 'attr_source');
  v_medium   text := public.attr_clean(new.raw_user_meta_data ->> 'attr_medium');
  v_campaign text := public.attr_clean(new.raw_user_meta_data ->> 'attr_campaign');
  v_ref      text := upper(btrim(coalesce(new.raw_user_meta_data ->> 'attr_ref', '')));
begin
  if v_source is null and v_medium is null and v_campaign is null and v_ref = '' then
    return new;
  end if;
  -- كود غير موجود (أو ذاتي) لا يُحفظ؛ نحفظ الوسوم وحدها.
  if v_ref <> '' and not exists (
    select 1 from public.referral_codes where code = v_ref and guardian_id <> new.id
  ) then
    v_ref := '';
  end if;
  if v_source is null and v_medium is null and v_campaign is null and v_ref = '' then
    return new;
  end if;
  insert into public.signup_attributions (user_id, source, medium, campaign, referral_code)
  values (new.id, v_source, v_medium, v_campaign, nullif(v_ref, ''))
  on conflict (user_id) do nothing;
  return new;
exception when others then
  raise warning 'record_signup_attribution: %', sqlerrm;
  return new;
end;
$$;

create trigger on_auth_user_created_attribution
  after insert on auth.users
  for each row execute function public.record_signup_attribution();

-- ── ٥) كود ولي الأمر وعدد من سجّلوا به ──────────────────────
-- الأبجدية بلا حروف ملتبسة (0 O 1 I). يُنشأ الكود عند أول طلب ويثبت.
create or replace function public.my_referral_summary()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  uid     uuid := auth.uid();
  v_code  text;
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_try   int := 0;
begin
  if uid is null or not exists (
    select 1 from public.user_profiles where id = uid and role = 'guardian' and archived_at is null
  ) then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  select code into v_code from public.referral_codes where guardian_id = uid;
  while v_code is null and v_try < 10 loop
    v_try := v_try + 1;
    v_code := 'RAED-' || (
      select string_agg(substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1), '')
      from generate_series(1, 6)
    );
    begin
      insert into public.referral_codes (guardian_id, code) values (uid, v_code);
    exception when unique_violation then
      -- تصادم كود (نادر) أو سباق على الصف نفسه: أعد القراءة وإلا جرّب غيره.
      select code into v_code from public.referral_codes where guardian_id = uid;
    end;
  end loop;
  if v_code is null then
    raise exception 'تعذّر إنشاء الكود' using errcode = '55000';
  end if;

  return jsonb_build_object(
    'code', v_code,
    'invited', (select count(*) from public.signup_attributions where referral_code = v_code));
end;
$$;

-- ── ٦) مصادر التسجيل للإدارة (أعداد مجمّعة) ─────────────────
create or replace function public.admin_signup_sources(p_days integer default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_since timestamptz := now() - make_interval(days => v_days);
  v_paid constant text[] := array['active', 'paused', 'completed'];
begin
  if not public.has_permission('canViewReports') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'days', v_days,
    'signups', (select count(*) from public.user_profiles where role = 'guardian' and created_at >= v_since),
    'tracked', (select count(*) from public.signup_attributions a
                 join public.user_profiles p on p.id = a.user_id
                where p.role = 'guardian' and p.created_at >= v_since),
    'referred', (select count(*) from public.signup_attributions a
                  join public.user_profiles p on p.id = a.user_id
                 where p.role = 'guardian' and p.created_at >= v_since and a.referral_code is not null),
    'rows', coalesce((
      select jsonb_agg(r order by r.signups desc, r.source, r.medium, r.campaign)
      from (
        select coalesce(a.source, '') as source, coalesce(a.medium, '') as medium, coalesce(a.campaign, '') as campaign,
               count(*) as signups,
               count(*) filter (where exists (
                 select 1 from public.enrollments e
                  where e.guardian_id = p.id and e.status::text = any (v_paid))) as paid
        from public.signup_attributions a
        join public.user_profiles p on p.id = a.user_id
        where p.role = 'guardian' and p.created_at >= v_since
        group by 1, 2, 3
        limit 50
      ) r), '[]'::jsonb));
end;
$$;

revoke all on function public.record_signup_attribution() from public, anon, authenticated;
revoke all on function public.my_referral_summary() from public, anon;
grant execute on function public.my_referral_summary() to authenticated;
revoke all on function public.admin_signup_sources(integer) from public, anon;
grant execute on function public.admin_signup_sources(integer) to authenticated;
