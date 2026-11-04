-- ═══════════════════════════════════════════════════════════════
-- موافقات ولي الأمر وطلبات حذف/تصدير البيانات
-- ═══════════════════════════════════════════════════════════════
-- الغرض: (١) سجل لا يُعدَّل بموافقة ولي الأمر على الشروط والخصوصية وحماية الطفل وإقراره بالولاية،
--   بنسخة النص وتوقيته (دليل قانوني، لأننا نتعامل مع بيانات قاصرين).
--   (٢) طلبات حذف الحساب/بيانات ابن/تصدير البيانات: يقدّمها ولي الأمر وتعالجها الإدارة بحالات وأسباب، ويُسجَّل القرار.
-- القيود: لا إدراج مباشر في الجدولين؛ الإدراج عبر دوال تتحقق من الدور. الموافقات لا تُعدَّل ولا تُحذف.
--   طلب مفتوح واحد لكل نوع (ولكل ابن). المعالجة تحتاج canManageUsers.
-- ملاحظة صدق: «completed» تعني أن الإدارة نفّذت الحذف/التصدير فعلًا بعد المراجعة (لا تنفيذ آلي هنا).
-- الترتيب: بعد 20261104020000. الرجوع: drop function public.admin_resolve_data_request(uuid, text, text);
--   drop function public.request_data_action(text, uuid, text); drop function public.record_guardian_consents(text);
--   drop table public.data_requests; drop table public.guardian_consents.
-- ═══════════════════════════════════════════════════════════════

-- ── ١) الموافقات ──────────────────────────────────────────────

create table public.guardian_consents (
  id          uuid primary key default gen_random_uuid(),
  guardian_id uuid not null references public.user_profiles (id) on delete cascade,
  kind        text not null check (kind in ('terms', 'privacy', 'child_protection', 'guardian_authority')),
  version     text not null check (char_length(btrim(version)) between 1 and 40),
  accepted_at timestamptz not null default now(),
  unique (guardian_id, kind, version)
);

alter table public.guardian_consents enable row level security;

create policy guardian_consents_select_own on public.guardian_consents
  for select to authenticated using (guardian_id = auth.uid());
create policy guardian_consents_select_staff on public.guardian_consents
  for select to authenticated using (public.has_permission('canManageUsers'));

-- يسجّل الموافقات الأربع بالنسخة المعطاة (إعادة الاستدعاء بنفس النسخة لا تكرّر ولا تغيّر التوقيت الأول).
create or replace function public.record_guardian_consents(p_version text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الموافقات لولي الأمر فقط' using errcode = '42501';
  end if;
  if char_length(v) not between 1 and 40 then
    raise exception 'نسخة النص غير صالحة' using errcode = '23514';
  end if;

  insert into public.guardian_consents (guardian_id, kind, version)
  select auth.uid(), k, v from unnest(array['terms', 'privacy', 'child_protection', 'guardian_authority']) as k
  on conflict (guardian_id, kind, version) do nothing;
end;
$$;

revoke execute on function public.record_guardian_consents(text) from public, anon;
grant execute on function public.record_guardian_consents(text) to authenticated;

-- ── ٢) طلبات البيانات ─────────────────────────────────────────

create table public.data_requests (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.user_profiles (id) on delete cascade,
  kind         text not null check (kind in ('delete_account', 'delete_child', 'export_data')),
  child_id     uuid references public.child_profiles (id) on delete set null,
  note         text check (note is null or char_length(note) <= 1000),
  status       text not null default 'open' check (status in ('open', 'in_review', 'completed', 'rejected')),
  review_note  text check (review_note is null or char_length(review_note) <= 1000),
  handled_by   uuid references public.user_profiles (id) on delete set null,
  handled_at   timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (kind <> 'delete_child' or child_id is not null),
  check (status not in ('completed', 'rejected') or handled_at is not null)
);

create index data_requests_requester_idx on public.data_requests (requester_id, created_at desc);
create index data_requests_status_idx on public.data_requests (status, created_at desc);
create index data_requests_child_idx on public.data_requests (child_id);
create index data_requests_handled_by_idx on public.data_requests (handled_by);

-- طلب مفتوح واحد لكل (مقدّم، نوع، ابن).
create unique index data_requests_open_uq
  on public.data_requests (requester_id, kind, coalesce(child_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status in ('open', 'in_review');

create trigger data_requests_touch before update on public.data_requests
  for each row execute function public.touch_updated_at();

alter table public.data_requests enable row level security;

create policy data_requests_select_own on public.data_requests
  for select to authenticated using (requester_id = auth.uid());
create policy data_requests_select_staff on public.data_requests
  for select to authenticated using (public.has_permission('canManageUsers'));

create or replace function public.request_data_action(p_kind text, p_child uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and p.role = 'guardian' and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الطلب لولي الأمر فقط' using errcode = '42501';
  end if;
  if p_kind not in ('delete_account', 'delete_child', 'export_data') then
    raise exception 'نوع الطلب غير صالح' using errcode = '23514';
  end if;
  if p_kind = 'delete_child' then
    if p_child is null or not exists (
      select 1 from public.child_profiles c where c.id = p_child and c.guardian_id = auth.uid()
    ) then
      raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
    end if;
  else
    p_child := null;
  end if;
  if note_clean is not null and char_length(note_clean) > 1000 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;

  begin
    insert into public.data_requests (requester_id, kind, child_id, note)
    values (auth.uid(), p_kind, p_child, note_clean)
    returning id into rid;
  exception when unique_violation then
    raise exception 'لديك طلب مفتوح من هذا النوع بالفعل، ونتابعه' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'طلب بيانات جديد', 'طلب حذف/تصدير بيانات من ولي أمر', '/admin/data-requests');
  return rid;
end;
$$;

revoke execute on function public.request_data_action(text, uuid, text) from public, anon;
grant execute on function public.request_data_action(text, uuid, text) to authenticated;

create or replace function public.admin_resolve_data_request(p_request uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية معالجة طلبات البيانات' using errcode = '42501';
  end if;
  if p_status not in ('in_review', 'completed', 'rejected') then
    raise exception 'حالة غير صالحة' using errcode = '23514';
  end if;
  if p_status = 'rejected' and note_clean is null then
    raise exception 'اكتب سبب الرفض' using errcode = '23514';
  end if;

  select * into r from public.data_requests where id = p_request for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = '23514';
  end if;
  if r.status in ('completed', 'rejected') then
    raise exception 'الطلب محسوم بالفعل' using errcode = '23514';
  end if;

  update public.data_requests
     set status = p_status, review_note = coalesce(note_clean, review_note),
         handled_by = auth.uid(),
         handled_at = case when p_status in ('completed', 'rejected') then now() else handled_at end
   where id = p_request;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'data_request_' || p_status, 'data_requests', p_request::text,
          jsonb_build_object('kind', r.kind));

  perform public.notify_user(
    r.requester_id,
    case p_status when 'in_review' then 'طلبك قيد المراجعة' when 'completed' then 'اكتمل طلبك' else 'تعذّر تنفيذ طلبك' end,
    case p_status when 'in_review' then 'بدأنا مراجعة طلب البيانات الخاص بك.'
                  when 'completed' then 'نفّذنا طلب البيانات الخاص بك.'
                  else coalesce(note_clean, 'راجع تفاصيل الطلب.') end,
    '/account/privacy'
  );
end;
$$;

revoke execute on function public.admin_resolve_data_request(uuid, text, text) from public, anon;
grant execute on function public.admin_resolve_data_request(uuid, text, text) to authenticated;
