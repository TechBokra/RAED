-- ═══════════════════════════════════════════════════════════════
-- الغرض: القياس بثلاث نقاط (قبلي / منتصف / بعدي) وثلاثة مستويات لكل محور، من ثلاثة مصادر (الطفل من 10 سنوات، ملاحظة المدرب،
--        استبيان ولي الأمر). مبني مغلقًا: لا يعمل حتى يفتحه المالك، ولا تظهر نتيجة حتى يضبط المدير العلمي العتبات ويُراجَع الناتج.
-- الفكرة: measurement_items بنود مقياس مصغّر لكل (محور × فئة عمرية × مصدر × نسخة A/B) يحررها المدير العلمي من اللوحة (مسودة ثم معتمدة).
--        الإجابات في measurement_responses بمقياس 1–4 (والبنود العكسية تُقلب). نتيجة المحور = متوسط درجات المصادر المتاحة (0–100)،
--        بشرط مصدرين على الأقل وإجابة 70% من بنود كل مصدر. المستوى (starting/progressing/mastered) من measurement_thresholds
--        (low/high لكل محور وفئة)؛ بلا عتبات لا مستوى. النسخة: القبلي A، المنتصف B، البعدي A.
--        التوقيت: القبلي مفتوح حتى جلستين مكتملتين، المنتصف من نصف الخطة، البعدي بعد اكتمالها. ليس تشخيصًا ولا تصنيفًا للطفل.
--        يراجع مشرف الجودة النتيجة قبل ظهورها لولي الأمر؛ وولي الأمر لا يرى إلا المستوى (لا الدرجات ولا الإجابات)، وفي المجالات
--        الخاصة للمراهق (سياسة privacy.teen) يُستبعد مصدر الطفل من المستوى الذي يراه ولي الأمر.
-- الأثر: جداول measurement_items وmeasurement_thresholds وmeasurement_responses وmeasurement_reviews؛ إعداد measurement.config
--        (enabled=false افتراضيًا)؛ دوال الضبط والتحرير والتعبئة والحساب والمراجعة وتقرير ولي الأمر. لا تعديل على جداول قائمة.
-- الرجوع: drop function public.guardian_measurement_report(uuid), public.admin_review_measurement(uuid, text),
--   public.admin_measurement_review_queue(), public.measurement_scores(uuid, text, boolean), public.submit_measurement(uuid, text, text, jsonb),
--   public.measurement_form_items(uuid, text, text), public.measurement_my_source(uuid), public.measurement_status(uuid), public.measurement_point_open(uuid, text),
--   public.measurement_form_for(text), public.teen_domain_private(uuid, public.content_domain), public.admin_set_measurement_threshold(public.content_domain, public.age_band, numeric, numeric),
--   public.admin_approve_measurement_items(public.content_domain, public.age_band, text, text), public.admin_delete_measurement_item(uuid),
--   public.admin_update_measurement_item(uuid, text, boolean), public.admin_add_measurement_items(public.content_domain, public.age_band, text, text, jsonb),
--   public.admin_set_measurement_enabled(boolean), public.measurement_enabled();
--   drop table public.measurement_reviews, public.measurement_responses, public.measurement_thresholds, public.measurement_items;
--   delete from public.site_settings where key = 'measurement.config'.
-- التحقق: supabase/tests/measurement.test.sql
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الجداول ─────────────────────────────────────────────────
create table public.measurement_items (
  id          uuid primary key default gen_random_uuid(),
  domain      public.content_domain not null,
  age_band    public.age_band not null,
  source      text not null check (source in ('child', 'trainer', 'guardian')),
  form        text not null check (form in ('A', 'B')),
  position    integer not null check (position >= 1),
  body        text not null check (char_length(btrim(body)) between 3 and 300),
  reverse     boolean not null default false,
  status      text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid references public.user_profiles (id) on delete set null,
  approved_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (domain, age_band, source, form, position),
  -- لا بنود للطفل في فئة 6–9 (الطفل يجيب من 10 سنوات)
  check (source <> 'child' or age_band <> '6-9'),
  check (status <> 'approved' or approved_at is not null)
);
create index measurement_items_approved_by_idx on public.measurement_items (approved_by);

create table public.measurement_thresholds (
  domain         public.content_domain not null,
  age_band       public.age_band not null,
  low            numeric not null,
  high           numeric not null,
  updated_by     uuid references public.user_profiles (id) on delete set null,
  updated_at     timestamptz not null default now(),
  primary key (domain, age_band),
  check (low > 0 and low < high and high <= 100)
);
create index measurement_thresholds_updated_by_idx on public.measurement_thresholds (updated_by);

create table public.measurement_responses (
  id            uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  point         text not null check (point in ('baseline', 'mid', 'end')),
  item_id       uuid not null references public.measurement_items (id) on delete restrict,
  value         smallint not null check (value between 1 and 4),
  respondent_id uuid not null references public.user_profiles (id) on delete cascade,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (enrollment_id, point, item_id)
);
create index measurement_responses_item_idx on public.measurement_responses (item_id);
create index measurement_responses_respondent_idx on public.measurement_responses (respondent_id);

create table public.measurement_reviews (
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  point         text not null check (point in ('baseline', 'mid', 'end')),
  reviewed_by   uuid references public.user_profiles (id) on delete set null,
  reviewed_at   timestamptz not null default now(),
  primary key (enrollment_id, point)
);
create index measurement_reviews_reviewed_by_idx on public.measurement_reviews (reviewed_by);

alter table public.measurement_items enable row level security;
alter table public.measurement_thresholds enable row level security;
alter table public.measurement_responses enable row level security;
alter table public.measurement_reviews enable row level security;

create policy measurement_items_select_staff on public.measurement_items
  for select to authenticated using (public.has_permission('canManageContent') or public.has_permission('canReviewQuality'));
create policy measurement_thresholds_select_staff on public.measurement_thresholds
  for select to authenticated using (public.has_permission('canManageContent') or public.has_permission('canReviewQuality'));
create policy measurement_responses_select_own on public.measurement_responses
  for select to authenticated using (respondent_id = auth.uid());
create policy measurement_responses_select_staff on public.measurement_responses
  for select to authenticated using (public.has_permission('canReviewQuality'));
create policy measurement_reviews_select_staff on public.measurement_reviews
  for select to authenticated using (public.has_permission('canReviewQuality') or public.has_permission('canManageContent'));
-- لا سياسات كتابة: الدوال أدناه وحدها.

-- ── ٢) الإعداد (مغلق افتراضيًا) ─────────────────────────────────
create or replace function public.measurement_enabled()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select (value ->> 'enabled')::boolean from public.site_settings where key = 'measurement.config'), false)
$$;
revoke execute on function public.measurement_enabled() from public, anon;
grant execute on function public.measurement_enabled() to authenticated;

create or replace function public.admin_set_measurement_enabled(p_enabled boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_enabled is null then
    raise exception 'قيمة غير صالحة.' using errcode = '23514';
  end if;
  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values ('measurement.config', jsonb_build_object('enabled', p_enabled), false, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = false, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', 'measurement.config', jsonb_build_object('enabled', p_enabled));
end;
$$;
revoke execute on function public.admin_set_measurement_enabled(boolean) from public, anon;
grant execute on function public.admin_set_measurement_enabled(boolean) to authenticated;

-- ── ٣) تحرير البنود والعتبات (المدير العلمي: صلاحية المحتوى) ─────────
-- p_items: مصفوفة {"body": "...", "reverse": true|false}. تُضاف مسودات بعد آخر موضع في المجموعة.
create or replace function public.admin_add_measurement_items(
  p_domain public.content_domain, p_age public.age_band, p_source text, p_form text, p_items jsonb
) returns integer language plpgsql security definer set search_path = public as $$
declare
  it    jsonb;
  pos   integer;
  n     integer := 0;
  body_ text;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_source not in ('child', 'trainer', 'guardian') or p_form not in ('A', 'B') then
    raise exception 'مصدر أو نسخة غير صالحة.' using errcode = '23514';
  end if;
  if p_source = 'child' and p_age = '6-9' then
    raise exception 'لا بنود للطفل في فئة 6–9 (يجيب من 10 سنوات).' using errcode = '23514';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'أضف من بند إلى 30 بندًا.' using errcode = '23514';
  end if;
  select coalesce(max(position), 0) into pos from public.measurement_items
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form;
  if pos + jsonb_array_length(p_items) > 30 then
    raise exception 'المجموعة لا تتجاوز 30 بندًا.' using errcode = '23514';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    body_ := btrim(coalesce(it ->> 'body', ''));
    if char_length(body_) < 3 or char_length(body_) > 300 then
      raise exception 'نص البند من 3 إلى 300 حرف.' using errcode = '23514';
    end if;
    pos := pos + 1;
    insert into public.measurement_items (domain, age_band, source, form, position, body, reverse)
    values (p_domain, p_age, p_source, p_form, pos, body_, coalesce((it ->> 'reverse')::boolean, false));
    n := n + 1;
  end loop;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'create', 'measurement_items', p_domain::text || '/' || p_age::text || '/' || p_source || '/' || p_form,
          jsonb_build_object('count', n));
  return n;
end;
$$;
revoke execute on function public.admin_add_measurement_items(public.content_domain, public.age_band, text, text, jsonb) from public, anon;
grant execute on function public.admin_add_measurement_items(public.content_domain, public.age_band, text, text, jsonb) to authenticated;

create or replace function public.admin_update_measurement_item(p_id uuid, p_body text, p_reverse boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.measurement_items;
  b text := btrim(coalesce(p_body, ''));
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select * into i from public.measurement_items where id = p_id;
  if not found then
    raise exception 'البند غير موجود.' using errcode = '23514';
  end if;
  if i.status <> 'draft' then
    raise exception 'البند المعتمد لا يُعدَّل (لئلا تتغير مقارنة القياسات).' using errcode = '23514';
  end if;
  if char_length(b) < 3 or char_length(b) > 300 then
    raise exception 'نص البند من 3 إلى 300 حرف.' using errcode = '23514';
  end if;
  update public.measurement_items set body = b, reverse = coalesce(p_reverse, false), updated_at = now() where id = p_id;
end;
$$;
revoke execute on function public.admin_update_measurement_item(uuid, text, boolean) from public, anon;
grant execute on function public.admin_update_measurement_item(uuid, text, boolean) to authenticated;

create or replace function public.admin_delete_measurement_item(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  i public.measurement_items;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select * into i from public.measurement_items where id = p_id;
  if not found then
    raise exception 'البند غير موجود.' using errcode = '23514';
  end if;
  if i.status <> 'draft' then
    raise exception 'البند المعتمد لا يُحذف.' using errcode = '23514';
  end if;
  delete from public.measurement_items where id = p_id;
end;
$$;
revoke execute on function public.admin_delete_measurement_item(uuid) from public, anon;
grant execute on function public.admin_delete_measurement_item(uuid) to authenticated;

-- اعتماد كل مسودات المجموعة دفعة واحدة (3–30 بندًا في المجموعة بعد الاعتماد).
create or replace function public.admin_approve_measurement_items(
  p_domain public.content_domain, p_age public.age_band, p_source text, p_form text
) returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
  total integer;
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  select count(*) into total from public.measurement_items
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form;
  if total < 3 then
    raise exception 'لا يُعتمد مقياس بأقل من 3 بنود.' using errcode = '23514';
  end if;
  update public.measurement_items
     set status = 'approved', approved_by = auth.uid(), approved_at = now(), updated_at = now()
   where domain = p_domain and age_band = p_age and source = p_source and form = p_form and status = 'draft';
  get diagnostics n = row_count;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'approve', 'measurement_items', p_domain::text || '/' || p_age::text || '/' || p_source || '/' || p_form,
          jsonb_build_object('approved', n));
  return n;
end;
$$;
revoke execute on function public.admin_approve_measurement_items(public.content_domain, public.age_band, text, text) from public, anon;
grant execute on function public.admin_approve_measurement_items(public.content_domain, public.age_band, text, text) to authenticated;

create or replace function public.admin_set_measurement_threshold(
  p_domain public.content_domain, p_age public.age_band, p_low numeric, p_high numeric
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canManageContent') then
    raise exception 'ليست لديك صلاحية إدارة المحتوى.' using errcode = '42501';
  end if;
  if p_low is null or p_high is null or p_low <= 0 or p_low >= p_high or p_high > 100 then
    raise exception 'العتبتان: 0 < الأولى < الثانية ≤ 100.' using errcode = '23514';
  end if;
  insert into public.measurement_thresholds (domain, age_band, low, high, updated_by, updated_at)
  values (p_domain, p_age, p_low, p_high, auth.uid(), now())
  on conflict (domain, age_band) do update
    set low = excluded.low, high = excluded.high, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'measurement_thresholds', p_domain::text || '/' || p_age::text,
          jsonb_build_object('low', p_low, 'high', p_high));
end;
$$;
revoke execute on function public.admin_set_measurement_threshold(public.content_domain, public.age_band, numeric, numeric) from public, anon;
grant execute on function public.admin_set_measurement_threshold(public.content_domain, public.age_band, numeric, numeric) to authenticated;

-- ── ٤) النسخة والتوقيت ─────────────────────────────────────────
create or replace function public.measurement_form_for(p_point text)
returns text language sql immutable set search_path = public as $$
  select case p_point when 'mid' then 'B' else 'A' end
$$;
revoke execute on function public.measurement_form_for(text) from public, anon;
grant execute on function public.measurement_form_for(text) to authenticated;

-- هل النقطة مفتوحة الآن للاشتراك؟ (القياس مفعّل + اشتراك فعّال/مكتمل + توقيت النقطة)
create or replace function public.measurement_point_open(p_enrollment uuid, p_point text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  e public.enrollments;
  total integer;
  done_n integer;
begin
  if not public.measurement_enabled() or p_point not in ('baseline', 'mid', 'end') then
    return false;
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found or e.status not in ('active', 'completed') then
    return false;
  end if;
  select pl.sessions_count into total from public.program_plans pl where pl.id = e.plan_id;
  select count(*) into done_n from public.sessions where enrollment_id = p_enrollment and status = 'completed';
  return case p_point
    when 'baseline' then done_n <= 2
    when 'mid' then done_n >= ceil(total / 2.0) and done_n < total
    else done_n >= total
  end;
end;
$$;
revoke execute on function public.measurement_point_open(uuid, text) from public, anon, authenticated;

-- المصدر الذي يمثله المستخدم الحالي في هذا الاشتراك (أو null).
create or replace function public.measurement_my_source(p_enrollment uuid)
returns text language plpgsql stable security definer set search_path = public as $$
declare
  e public.enrollments;
  c public.child_profiles;
  band public.age_band;
  me uuid := public.my_instructor_id();
begin
  if auth.uid() is null then return null; end if;
  select * into e from public.enrollments where id = p_enrollment;
  if not found then return null; end if;
  select * into c from public.child_profiles where id = e.child_id;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  if me is not null and (e.instructor_id = me or exists (select 1 from public.sessions s where s.enrollment_id = e.id and s.instructor_id = me)) then
    return 'trainer';
  end if;
  if e.guardian_id = auth.uid() then
    return 'guardian';
  end if;
  if c.account_profile_id = auth.uid() and band <> '6-9' then
    return 'child';
  end if;
  return null;
end;
$$;
revoke execute on function public.measurement_my_source(uuid) from public, anon;
grant execute on function public.measurement_my_source(uuid) to authenticated;

-- بنود نموذج مصدر في نقطة: للمصدر المخوَّل فقط، والبنود المعتمدة من نسخة النقطة وفئة برنامج الاشتراك.
create or replace function public.measurement_form_items(p_enrollment uuid, p_point text, p_source text)
returns table (item_id uuid, domain public.content_domain, item_position integer, body text, answered smallint)
language plpgsql stable security definer set search_path = public as $$
declare
  e public.enrollments;
  band public.age_band;
begin
  if public.measurement_my_source(p_enrollment) is distinct from p_source or not public.measurement_point_open(p_enrollment, p_point) then
    return;
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  return query
    select i.id, i.domain, i.position, i.body,
           (select r.value from public.measurement_responses r
             where r.enrollment_id = p_enrollment and r.point = p_point and r.item_id = i.id)
      from public.measurement_items i
     where i.age_band = band and i.source = p_source and i.form = public.measurement_form_for(p_point) and i.status = 'approved'
     order by i.domain, i.position;
end;
$$;
revoke execute on function public.measurement_form_items(uuid, text, text) from public, anon;
grant execute on function public.measurement_form_items(uuid, text, text) to authenticated;

-- ── ٥) الحفظ ───────────────────────────────────────────────────
-- p_answers: مصفوفة {"item": uuid, "value": 1..4}. تحفظ ما أُرسل (إعادة الإرسال تحدّث).
create or replace function public.submit_measurement(p_enrollment uuid, p_point text, p_source text, p_answers jsonb)
returns integer language plpgsql security definer set search_path = public as $$
declare
  a      jsonb;
  it     public.measurement_items;
  v      integer;
  band   public.age_band;
  n      integer := 0;
  e      public.enrollments;
begin
  if auth.uid() is null or public.measurement_my_source(p_enrollment) is distinct from p_source then
    raise exception 'لا تملك الإجابة عن هذا المقياس.' using errcode = '42501';
  end if;
  if not public.measurement_point_open(p_enrollment, p_point) then
    raise exception 'هذه النقطة من القياس غير مفتوحة الآن.' using errcode = '23514';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'array' or jsonb_array_length(p_answers) = 0 or jsonb_array_length(p_answers) > 300 then
    raise exception 'لا إجابات لحفظها.' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  for a in select * from jsonb_array_elements(p_answers) loop
    if jsonb_typeof(a -> 'value') is distinct from 'number' or jsonb_typeof(a -> 'item') is distinct from 'string' then
      raise exception 'إجابة غير صالحة.' using errcode = '23514';
    end if;
    v := (a ->> 'value')::numeric::integer;
    if (a ->> 'value')::numeric <> v or v not between 1 and 4 then
      raise exception 'الإجابة من 1 إلى 4.' using errcode = '23514';
    end if;
    select * into it from public.measurement_items where id = (a ->> 'item')::uuid;
    if not found or it.status <> 'approved' or it.source <> p_source or it.age_band <> band
       or it.form <> public.measurement_form_for(p_point) then
      raise exception 'بند لا ينتمي لهذا المقياس.' using errcode = '23514';
    end if;
    insert into public.measurement_responses (enrollment_id, point, item_id, value, respondent_id)
    values (p_enrollment, p_point, it.id, v, auth.uid())
    on conflict (enrollment_id, point, item_id) do update
      set value = excluded.value, respondent_id = excluded.respondent_id, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke execute on function public.submit_measurement(uuid, text, text, jsonb) from public, anon;
grant execute on function public.submit_measurement(uuid, text, text, jsonb) to authenticated;

-- ── ٦) الحساب ──────────────────────────────────────────────────
-- هل المجال «خاص» لهذا الطفل بحسب سياسة سرية المراهق؟ (للحجب عن ولي الأمر). غير قابلة للاستدعاء من العميل.
create or replace function public.teen_domain_private(p_child uuid, p_domain public.content_domain)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  cfg jsonb;
  birth date;
begin
  select value into cfg from public.site_settings where key = 'privacy.teen';
  if cfg is null then
    cfg := '{"enabled": true, "fromAge": 13, "domains": ["psychological", "social", "religious"]}'::jsonb;
  end if;
  if jsonb_typeof(cfg -> 'enabled') is distinct from 'boolean' or (cfg ->> 'enabled')::boolean is not true then
    return false;
  end if;
  select c.birth_date into birth from public.child_profiles c where c.id = p_child;
  if birth is null
     or date_part('year', age(public.cairo_today(), birth)) < coalesce((cfg ->> 'fromAge')::numeric, 13) then
    return false;
  end if;
  return jsonb_typeof(cfg -> 'domains') = 'array' and (cfg -> 'domains') ? p_domain::text;
end;
$$;
revoke execute on function public.teen_domain_private(uuid, public.content_domain) from public, anon, authenticated;

-- درجة ومستوى كل محور في نقطة. p_guardian: تُستبعد إجابات الطفل في المجالات الخاصة للمراهق.
-- المصدر يُحتسب إن أجيب ≥ 70% من بنوده المعتمدة في المحور؛ والمحور يحتاج مصدرين على الأقل. المستوى null بلا عتبات.
create or replace function public.measurement_scores(p_enrollment uuid, p_point text, p_guardian boolean)
returns table (domain public.content_domain, score numeric, sources integer, level text)
language plpgsql stable security definer set search_path = public as $$
declare
  e public.enrollments;
  band public.age_band;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if not found then return; end if;
  select pr.age_band into band from public.program_plans pl join public.programs pr on pr.id = pl.program_id where pl.id = e.plan_id;
  return query
  with per_source as (
    select i.domain as dom, i.source as src,
           count(*) as total,
           count(r.id) as answered,
           avg(case when r.id is null then null
                    when i.reverse then (4 - r.value) / 3.0 * 100
                    else (r.value - 1) / 3.0 * 100 end) as sc
      from public.measurement_items i
      left join public.measurement_responses r
        on r.item_id = i.id and r.enrollment_id = p_enrollment and r.point = p_point
     where i.age_band = band and i.form = public.measurement_form_for(p_point) and i.status = 'approved'
       and not (p_guardian and i.source = 'child' and public.teen_domain_private(e.child_id, i.domain))
     group by i.domain, i.source
  ), usable as (
    select dom, src, sc from per_source where answered > 0 and answered >= ceil(total * 0.7)
  ), dom_score as (
    select dom, avg(sc) as s, count(*)::integer as n from usable group by dom having count(*) >= 2
  )
  select d.dom, round(d.s, 1), d.n,
         case when t.domain is null then null
              when d.s < t.low then 'starting'
              when d.s < t.high then 'progressing'
              else 'mastered' end
    from dom_score d
    left join public.measurement_thresholds t on t.domain = d.dom and t.age_band = band
   order by d.dom;
end;
$$;
revoke execute on function public.measurement_scores(uuid, text, boolean) from public, anon, authenticated;

-- ── ٧) المراجعة وعرض ولي الأمر ──────────────────────────────────
-- طابور مراجعة: نقاط لها نتيجة بمجال واحد على الأقل ولم تُراجَع. للدرجات كاملة (لمن يملك الجودة فقط).
create or replace function public.admin_measurement_review_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  out jsonb := '[]'::jsonb;
  r record;
  doms jsonb;
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  for r in
    select distinct m.enrollment_id, m.point
      from public.measurement_responses m
     where not exists (select 1 from public.measurement_reviews v where v.enrollment_id = m.enrollment_id and v.point = m.point)
     order by 1, 2
     limit 50
  loop
    select coalesce(jsonb_agg(jsonb_build_object('domain', s.domain, 'score', s.score, 'sources', s.sources, 'level', s.level) order by s.domain), '[]'::jsonb)
      into doms from public.measurement_scores(r.enrollment_id, r.point, false) s;
    if jsonb_array_length(doms) > 0 then
      out := out || jsonb_build_array(jsonb_build_object(
        'enrollmentId', r.enrollment_id, 'point', r.point, 'domains', doms,
        'childFirstName', split_part((select c.full_name from public.enrollments e join public.child_profiles c on c.id = e.child_id where e.id = r.enrollment_id), ' ', 1)));
    end if;
  end loop;
  return out;
end;
$$;
revoke execute on function public.admin_measurement_review_queue() from public, anon;
grant execute on function public.admin_measurement_review_queue() to authenticated;

create or replace function public.admin_review_measurement(p_enrollment uuid, p_point text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.has_permission('canReviewQuality') then
    raise exception 'ليست لديك صلاحية مراجعة الجودة.' using errcode = '42501';
  end if;
  if p_point not in ('baseline', 'mid', 'end') then
    raise exception 'نقطة غير صالحة.' using errcode = '23514';
  end if;
  if not exists (select 1 from public.measurement_scores(p_enrollment, p_point, false)) then
    raise exception 'لا نتيجة مكتملة لهذه النقطة بعد (يلزم مصدران على الأقل).' using errcode = '23514';
  end if;
  insert into public.measurement_reviews (enrollment_id, point, reviewed_by, reviewed_at)
  values (p_enrollment, p_point, auth.uid(), now())
  on conflict (enrollment_id, point) do update set reviewed_by = excluded.reviewed_by, reviewed_at = excluded.reviewed_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'approve', 'measurement_review', p_enrollment::text || '/' || p_point, '{}'::jsonb);
end;
$$;
revoke execute on function public.admin_review_measurement(uuid, text) from public, anon;
grant execute on function public.admin_review_measurement(uuid, text) to authenticated;

-- ما يراه ولي الأمر: المستوى فقط (لا درجات ولا إجابات) للنقاط التي روجعت، حين يكون القياس مفعّلًا والعتبات مضبوطة.
create or replace function public.guardian_measurement_report(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  out jsonb := '[]'::jsonb;
  pt text;
  doms jsonb;
begin
  if auth.uid() is null or not public.measurement_enabled()
     or not exists (select 1 from public.enrollments e where e.id = p_enrollment and e.guardian_id = auth.uid()) then
    return out;
  end if;
  foreach pt in array array['baseline', 'mid', 'end'] loop
    if exists (select 1 from public.measurement_reviews v where v.enrollment_id = p_enrollment and v.point = pt) then
      select coalesce(jsonb_agg(jsonb_build_object('domain', s.domain, 'level', s.level) order by s.domain), '[]'::jsonb)
        into doms from public.measurement_scores(p_enrollment, pt, true) s where s.level is not null;
      if jsonb_array_length(doms) > 0 then
        out := out || jsonb_build_array(jsonb_build_object('point', pt, 'domains', doms));
      end if;
    end if;
  end loop;
  return out;
end;
$$;
revoke execute on function public.guardian_measurement_report(uuid) from public, anon;
grant execute on function public.guardian_measurement_report(uuid) to authenticated;

-- حالة النقاط لاشتراك للمصدر الحالي: هل النقطة مفتوحة، وكم بندًا أُجيب من كم، وهل روجعت.
create or replace function public.measurement_status(p_enrollment uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  src text := public.measurement_my_source(p_enrollment);
  out jsonb := '[]'::jsonb;
  pt text;
  total integer;
  done_n integer;
  band public.age_band;
begin
  if src is null or not public.measurement_enabled() then
    return out;
  end if;
  select pr.age_band into band from public.enrollments e join public.program_plans pl on pl.id = e.plan_id
    join public.programs pr on pr.id = pl.program_id where e.id = p_enrollment;
  foreach pt in array array['baseline', 'mid', 'end'] loop
    select count(*) into total from public.measurement_items i
     where i.age_band = band and i.source = src and i.form = public.measurement_form_for(pt) and i.status = 'approved';
    select count(*) into done_n from public.measurement_responses r
      join public.measurement_items i on i.id = r.item_id
     where r.enrollment_id = p_enrollment and r.point = pt and i.source = src;
    out := out || jsonb_build_array(jsonb_build_object(
      'point', pt, 'open', public.measurement_point_open(p_enrollment, pt), 'total', total, 'answered', done_n));
  end loop;
  return out;
end;
$$;
revoke execute on function public.measurement_status(uuid) from public, anon;
grant execute on function public.measurement_status(uuid) to authenticated;
