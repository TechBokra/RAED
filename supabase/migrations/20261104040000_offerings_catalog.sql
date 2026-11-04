-- ═══════════════════════════════════════════════════════════════
-- كتالوج الورش والدورات القصيرة والاستشارات + تسجيل اهتمام أولياء الأمور
-- ═══════════════════════════════════════════════════════════════
-- الغرض: عرض ما تقدّمه رائد خارج الاشتراك الأسبوعي (ورش جماعية قصيرة، خدمات استشارية لأولياء الأمور)
--   من وثائق المشروع، بحالة «مسودة/منشور» يقررها المالك من لوحة الإدارة. لا دفع ولا حجز هنا:
--   وليّ الأمر يسجّل اهتمامه فتتواصل الإدارة معه (ما يطابق دليل الورش: تُفتح الورش عند الطلب).
-- القيود: القراءة العامة للمنشور فقط؛ الكتابة بصلاحية canManageContent؛ الاهتمام عبر دالة تتحقق من الدور
--   والنشر وملكية الابن، ومعالجته بصلاحية canManageUsers مع سجل تدقيق.
-- الترتيب: بعد 20261104030000. الرجوع: drop function public.admin_set_interest_status(uuid, text);
--   drop function public.express_offering_interest(uuid, uuid, text); drop table public.offering_interests;
--   drop table public.offerings.
-- ═══════════════════════════════════════════════════════════════

create table public.offerings (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,80}$'),
  kind          text not null check (kind in ('workshop', 'consultation')),
  title         text not null check (char_length(btrim(title)) between 2 and 200),
  domain        public.content_domain,
  category      text check (category is null or char_length(category) <= 200),
  age_min       smallint check (age_min is null or age_min between 3 and 25),
  age_max       smallint check (age_max is null or age_max between 3 and 25),
  audience      text check (audience is null or char_length(audience) <= 200),
  goal          text check (goal is null or char_length(goal) <= 1000),
  description   text check (description is null or char_length(description) <= 2000),
  topics        text[] not null default '{}',
  activities    text[] not null default '{}',
  duration_note text check (duration_note is null or char_length(duration_note) <= 200),
  price_note    text check (price_note is null or char_length(price_note) <= 500),
  notes         text check (notes is null or char_length(notes) <= 500),
  source        text not null check (char_length(source) between 1 and 300),
  status        text not null default 'draft' check (status in ('draft', 'published')),
  sort_order    integer not null default 0,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((age_min is null) = (age_max is null)),
  check (age_min is null or age_min <= age_max),
  check (kind <> 'workshop' or age_min is not null),
  check (status = 'draft' or goal is not null or description is not null)
);

create index offerings_listing_idx on public.offerings (status, kind, sort_order);

create or replace function public.offerings_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') then
    new.published_at := now();
  elsif new.status = 'draft' then
    new.published_at := null;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger offerings_stamp before insert or update on public.offerings
  for each row execute function public.offerings_stamp();

create trigger offerings_audit after update on public.offerings
  for each row execute function public.audit_column_changes('status');

alter table public.offerings enable row level security;

create policy offerings_select_published on public.offerings
  for select to anon, authenticated using (status = 'published');
create policy offerings_select_staff on public.offerings
  for select to authenticated using (public.has_permission('canManageContent'));
create policy offerings_insert_staff on public.offerings
  for insert to authenticated with check (public.has_permission('canManageContent'));
create policy offerings_update_staff on public.offerings
  for update to authenticated
  using (public.has_permission('canManageContent'))
  with check (public.has_permission('canManageContent'));
create policy offerings_delete_staff on public.offerings
  for delete to authenticated using (public.has_permission('canManageContent') and status = 'draft');

-- ── اهتمام أولياء الأمور ──────────────────────────────────────

create table public.offering_interests (
  id          uuid primary key default gen_random_uuid(),
  offering_id uuid not null references public.offerings (id) on delete cascade,
  guardian_id uuid not null references public.user_profiles (id) on delete cascade,
  child_id    uuid references public.child_profiles (id) on delete set null,
  note        text check (note is null or char_length(note) <= 500),
  status      text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  handled_by  uuid references public.user_profiles (id) on delete set null,
  handled_at  timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index offering_interests_offering_idx on public.offering_interests (offering_id, status);
create index offering_interests_guardian_idx on public.offering_interests (guardian_id, created_at desc);
create index offering_interests_child_idx on public.offering_interests (child_id);
create index offering_interests_handled_by_idx on public.offering_interests (handled_by);

-- اهتمام مفتوح واحد لكل (عرض، ولي أمر).
create unique index offering_interests_open_uq on public.offering_interests (offering_id, guardian_id)
  where status <> 'closed';

create trigger offering_interests_touch before update on public.offering_interests
  for each row execute function public.touch_updated_at();

alter table public.offering_interests enable row level security;

create policy offering_interests_select_own on public.offering_interests
  for select to authenticated using (guardian_id = auth.uid());
create policy offering_interests_select_staff on public.offering_interests
  for select to authenticated using (public.has_permission('canManageUsers'));

create or replace function public.express_offering_interest(
  p_offering uuid, p_child uuid default null, p_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  o record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'تسجيل الاهتمام لولي الأمر فقط' using errcode = '42501';
  end if;

  select id, title, status into o from public.offerings where id = p_offering;
  if not found or o.status <> 'published' then
    raise exception 'هذا العرض غير متاح حاليًا' using errcode = '23514';
  end if;

  if p_child is not null and not exists (
    select 1 from public.child_profiles c where c.id = p_child and c.guardian_id = auth.uid()
  ) then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if note_clean is not null and char_length(note_clean) > 500 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;

  begin
    insert into public.offering_interests (offering_id, guardian_id, child_id, note)
    values (p_offering, auth.uid(), p_child, note_clean)
    returning id into rid;
  exception when unique_violation then
    raise exception 'سجّلتَ اهتمامك بهذا العرض بالفعل، وسنتواصل معك' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'اهتمام جديد بعرض', o.title, '/admin/offerings');
  return rid;
end;
$$;

revoke execute on function public.express_offering_interest(uuid, uuid, text) from public, anon;
grant execute on function public.express_offering_interest(uuid, uuid, text) to authenticated;

create or replace function public.admin_set_interest_status(p_interest uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية معالجة الاهتمامات' using errcode = '42501';
  end if;
  if p_status not in ('contacted', 'closed') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;

  select * into r from public.offering_interests where id = p_interest for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status = 'closed' then
    raise exception 'الطلب مغلق بالفعل' using errcode = '23514';
  end if;

  update public.offering_interests
     set status = p_status, handled_by = auth.uid(), handled_at = now()
   where id = p_interest;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'interest_' || p_status, 'offering_interests', p_interest::text,
          jsonb_build_object('offering_id', r.offering_id));
end;
$$;

revoke execute on function public.admin_set_interest_status(uuid, text) from public, anon;
grant execute on function public.admin_set_interest_status(uuid, text) to authenticated;
