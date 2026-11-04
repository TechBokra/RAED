-- ═══════════════════════════════════════════════════════════════
-- المسار المستقل لمن بلغ 18 وفك ربط «المستخدم» من الإدارة
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: (١) «مستخدم» عمره 18 فأكثر راشد قانونيًا: يستطيع أن يبدأ مسارًا مستقلًا يشترك فيه ويدفع ويتابع
--   بنفسه دون ولي أمر؛ (٢) الإدارة تفك ربط مستخدم بولي أمره (مثلًا ربط بالخطأ) ليعود لمرحلة الكود.
--
-- الفكرة:
--   • المسار المستقل: ملف طفل للمستخدم نفسه (guardian_id = account_profile_id = المستخدم). بهذا تعمل المنظومة
--     كلها بلا جدول ثانٍ: الاشتراك والدفع والجلسات والتقارير والمراسلة تتبع guardian_id كما هي.
--     الدوال التي تشترط «ولي أمر» تقبل الآن أيضًا المستخدم الراشد عبر acts_as_guardian_role.
--     مستخدم دون 18 لا يستفيد: يظل مشروطًا بولي أمر.
--   • فك الربط: للإدارة المخوَّلة فقط، ولا يتم مع اشتراك جارٍ (معلّق/بانتظار تحقق/فعّال/موقوف). يُؤرشَف
--     ملف الطفل القديم (يحفظ السجل) ويُفصل عنه حساب المستخدم، فيعود يولّد كودًا. لا فك لمسار مستقل.
--
-- الترتيب: بعد 20261104090100_member_accounts.sql.
-- التحقق: supabase/tests/member_independent_unlink.test.sql
-- الرجوع (يدويًا): drop function public.start_independent_member(), public.admin_unlink_member(uuid, text);
--   إعادة تعريف child_profiles_guard من 20261104090100 والدوال الخمس من ملفاتها الأصلية؛
--   drop function public.acts_as_guardian_role(public.user_role, date).
-- ═══════════════════════════════════════════════════════════════

-- ── ١) هل الحساب يتصرف كولي أمر؟ ─────────────────────────────
-- ولي الأمر، أو «مستخدم» راشد (18 فأكثر). تُستعمل داخل الدوال التي كانت تشترط role = 'guardian'.

create or replace function public.acts_as_guardian_role(r public.user_role, bd date)
returns boolean language sql immutable as $$
  select r = 'guardian'
      or (r = 'member' and bd is not null and date_part('year', age(current_date, bd)) >= 18)
$$;

-- ── ٢) حارس ملف الطفل: يقبل المسار المستقل ───────────────────

create or replace function public.child_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  guardian_role public.user_role;
  guardian_bd   date;
  account_role  public.user_role;
  link_ok       boolean := coalesce(current_setting('raed.member_link', true), '') = 'on';
  self_managed  boolean;
begin
  new.updated_at := now();

  select role, birth_date into guardian_role, guardian_bd from public.user_profiles where id = new.guardian_id;
  self_managed := new.guardian_id is not distinct from new.account_profile_id;
  if guardian_role is distinct from 'guardian'
     and not (self_managed and public.acts_as_guardian_role(guardian_role, guardian_bd)) then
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

-- ── ٣) الدوال التي كانت لولي الأمر فقط (نفس المتن، والشرط الآن acts_as_guardian_role) ──

create or replace function public.record_guardian_consents(p_version text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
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

create or replace function public.request_data_action(p_kind text, p_child uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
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
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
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

create or replace function public.submit_intake_assessment(
  p_child uuid, p_version text, p_ratings jsonb,
  p_goals text default null, p_concerns text default null, p_strengths text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  v text := btrim(coalesce(p_version, ''));
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'الاستبيان لولي الأمر فقط' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.child_profiles c
     where c.id = p_child and c.guardian_id = auth.uid() and c.archived_at is null
  ) then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if char_length(v) not between 1 and 40 then
    raise exception 'نسخة الاستبيان غير صالحة' using errcode = '23514';
  end if;
  if p_ratings is null or jsonb_typeof(p_ratings) <> 'object' or pg_column_size(p_ratings) > 8192 then
    raise exception 'إجابات غير صالحة' using errcode = '23514';
  end if;

  insert into public.intake_assessments (child_id, guardian_id, version, ratings, goals, concerns, strengths)
  values (p_child, auth.uid(), v, p_ratings,
          nullif(btrim(coalesce(p_goals, '')), ''),
          nullif(btrim(coalesce(p_concerns, '')), ''),
          nullif(btrim(coalesce(p_strengths, '')), ''))
  on conflict (child_id, version) do update
    set ratings = excluded.ratings, goals = excluded.goals,
        concerns = excluded.concerns, strengths = excluded.strengths
  returning id into rid;
  return rid;
end;
$$;

create or replace function public.request_intro_session(p_child uuid, p_note text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  child_name text;
  note_clean text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not exists (
    select 1 from public.user_profiles p
     where p.id = auth.uid() and public.acts_as_guardian_role(p.role, p.birth_date) and p.archived_at is null and p.suspended_at is null
  ) then
    raise exception 'طلب الجلسة التعريفية لولي الأمر فقط' using errcode = '42501';
  end if;
  select full_name into child_name from public.child_profiles c
   where c.id = p_child and c.guardian_id = auth.uid() and c.archived_at is null;
  if not found then
    raise exception 'اختر ابنًا من أبنائك' using errcode = '23514';
  end if;
  if note_clean is not null and char_length(note_clean) > 500 then
    raise exception 'الملاحظة طويلة جدًا' using errcode = '23514';
  end if;
  if exists (select 1 from public.intro_sessions where child_id = p_child and status = 'completed') then
    raise exception 'أُجريت الجلسة التعريفية لهذا الابن من قبل' using errcode = '23514';
  end if;

  begin
    insert into public.intro_sessions (child_id, guardian_id, note)
    values (p_child, auth.uid(), note_clean) returning id into rid;
  exception when unique_violation then
    raise exception 'لديك طلب جلسة تعريفية مفتوح لهذا الابن' using errcode = '23514';
  end;

  perform public.notify_staff('canManageUsers', 'طلب جلسة تعريفية مجانية', child_name, '/admin/intake');
  return rid;
end;
$$;

-- ── ٤) بدء المسار المستقل (18 فأكثر) ─────────────────────────

create or replace function public.start_independent_member()
returns uuid language plpgsql security definer set search_path = public as $$
declare
  uid  uuid := auth.uid();
  mp   public.user_profiles;
  cid  uuid;
begin
  select * into mp from public.user_profiles
   where id = uid and role = 'member' and archived_at is null and suspended_at is null;
  if mp.id is null then
    raise exception 'المسار المستقل لحساب «مستخدم» فقط' using errcode = '42501';
  end if;
  if mp.birth_date is null or date_part('year', age(current_date, mp.birth_date)) < 18 then
    raise exception 'المسار المستقل لمن بلغ 18 سنة. اطلب من ولي أمرك ربط حسابك بالكود.' using errcode = '23514';
  end if;
  if exists (select 1 from public.child_profiles c where c.account_profile_id = uid and c.archived_at is null) then
    raise exception 'حسابك مرتبط بالفعل' using errcode = '23514';
  end if;

  perform set_config('raed.member_link', 'on', true);
  insert into public.child_profiles (guardian_id, full_name, birth_date, account_profile_id)
  values (uid, mp.full_name, mp.birth_date, uid)
  returning id into cid;
  perform set_config('raed.member_link', 'off', true);

  delete from public.member_link_codes where member_id = uid and used_at is null;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (uid, 'member_independent_started', 'child_profile', cid::text, '{}'::jsonb);

  return cid;
end;
$$;

-- ── ٥) فك الربط (الإدارة) ───────────────────────────────────

create or replace function public.admin_unlink_member(p_member uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  reason_clean text := btrim(coalesce(p_reason, ''));
  c            public.child_profiles;
begin
  if not public.has_permission('canManageUsers') then
    raise exception 'ليس لديك صلاحية فك الربط' using errcode = '42501';
  end if;
  if char_length(reason_clean) not between 3 and 300 then
    raise exception 'اكتب سبب فك الربط (3–300 حرفًا)' using errcode = '23514';
  end if;

  select * into c from public.child_profiles
   where account_profile_id = p_member and archived_at is null;
  if c.id is null then
    raise exception 'هذا الحساب غير مرتبط بولي أمر' using errcode = '23514';
  end if;
  if c.guardian_id = p_member then
    raise exception 'هذا مسار مستقل، لا فك ربط له' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.enrollments e
     where e.child_id = c.id
       and e.status in ('pending_payment', 'awaiting_verification', 'active', 'paused')
  ) then
    raise exception 'يوجد اشتراك جارٍ لهذا الحساب. أنهِه أو ألغِه أولًا.' using errcode = '23514';
  end if;

  update public.child_profiles
     set account_profile_id = null, archived_at = now()
   where id = c.id;

  insert into public.notifications (recipient_id, title, message, link)
  values (p_member, 'فُكّ ربط حسابك بولي أمرك',
          'يمكنك إنشاء كود جديد وربط حسابك من صفحتك.', '/member'),
         (c.guardian_id, 'فُكّ ربط حساب ابنك',
          'فكّت الإدارة ربط حساب ' || c.full_name || ' بحسابك. للتواصل مع الدعم إن كان ذلك غير متوقع.', '/account');

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'member_unlinked', 'child_profile', c.id::text,
          jsonb_build_object('member_id', p_member, 'guardian_id', c.guardian_id, 'reason', reason_clean));
end;
$$;

revoke execute on function public.start_independent_member() from public, anon;
revoke execute on function public.admin_unlink_member(uuid, text) from public, anon;
grant execute on function public.start_independent_member() to authenticated;
grant execute on function public.admin_unlink_member(uuid, text) to authenticated;
