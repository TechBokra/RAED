-- ═══════════════════════════════════════════════════════════════
-- أكواد الخصم (خصم الإطلاق 20% وغيره)
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: دعم خصم الإطلاق (20%) وأي أكواد لاحقة بحساب آمن من الخادم، دون أن يستطيع ولي الأمر تخمين الأكواد أو العبث بالمبلغ.
--
-- القواعد:
--   • الكود يُنشئه ويديره إداري بصلاحية canManageSettings؛ ولي الأمر لا يقرأ الجدول أبدًا
--     (لا يمكنه تخمين الأكواد بالاستعلام). يكتب نص الكود فقط عند الاشتراك.
--   • الخصم يُحسب في مُشغِّل إدخال الاشتراك (security definer) من سعر الخطة وقاعدة الكود:
--     لا يُقبل أي خصم أو مبلغ من العميل. نسبة (1–100%) أو مبلغ ثابت، ولا يتجاوز سعر الخطة.
--   • الكود غير الصالح (غير موجود/موقوف/منتهٍ/نفد) له رسالة واحدة (لا نكشف أيها).
--   • العدّاد uses_count يُحجز بقفل صف الكود (for update) فلا يتجاوز max_uses عند التزامن،
--     وقيد check يمنع ذلك أيضًا. إلغاء اشتراك قبل التأكيد يُرجع الاستخدام.
--   • code/kind/value لا تُعدَّل بعد الإنشاء (حتى لا يتغير ما اتُّفق عليه)؛ يُوقَف الكود ويُنشأ غيره.
--   • الإنشاء والتعديل يُسجَّلان في audit_logs.
--
-- الترتيب: بعد 20261103110000. الرجوع: drop table discount_codes cascade + عمودا enrollments + استعادة الدالتين.
-- ═══════════════════════════════════════════════════════════════

create table public.discount_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique check (code ~ '^[A-Z0-9_-]{3,32}$'),
  kind        text not null check (kind in ('percent', 'fixed')),
  value       numeric(10, 2) not null check (value > 0),
  max_uses    integer check (max_uses is null or max_uses > 0),
  uses_count  integer not null default 0 check (uses_count >= 0),
  valid_from  timestamptz,
  valid_until timestamptz,
  is_active   boolean not null default true,
  note        text check (note is null or char_length(note) <= 300),
  created_by  uuid references public.user_profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (valid_from is null or valid_until is null or valid_until > valid_from),
  check (max_uses is null or uses_count <= max_uses)
);

alter table public.discount_codes enable row level security;

create policy discount_codes_admin_all on public.discount_codes
  for all to authenticated
  using (public.has_permission('canManageSettings'))
  with check (public.has_permission('canManageSettings'));

-- حراسة التعديل: الحقول الجوهرية ثابتة، والعدّاد لا يُلمس من العميل.
create or replace function public.discount_codes_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if auth.uid() is null then return new; end if;
  if new.id is distinct from old.id or new.code is distinct from old.code
     or new.kind is distinct from old.kind or new.value is distinct from old.value
     or new.created_by is distinct from old.created_by or new.created_at is distinct from old.created_at then
    raise exception 'لا تُعدَّل قيمة الكود ولا نوعه؛ أوقفه وأنشئ كودًا جديدًا' using errcode = '42501';
  end if;
  -- العدّاد يغيّره مُشغِّلا الاشتراك فقط (عمق المُشغِّلات > 1)، لا أي تحديث مباشر.
  if new.uses_count is distinct from old.uses_count and pg_trigger_depth() <= 1 then
    raise exception 'عدّاد الاستخدام يُحدَّث تلقائيًا ولا يُعدَّل يدويًا' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger discount_codes_guard_trg
  before update on public.discount_codes
  for each row execute function public.discount_codes_guard();

create or replace function public.discount_codes_after_insert_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then
    insert into public.audit_logs (actor_id, action, entity, entity_id, details)
    values (auth.uid(), 'create', 'discount_codes', new.id::text,
            jsonb_build_object('code', new.code, 'kind', new.kind, 'value', new.value, 'max_uses', new.max_uses));
  end if;
  return new;
end;
$$;

create trigger discount_codes_audit_insert
  after insert on public.discount_codes
  for each row execute function public.discount_codes_after_insert_audit();

create trigger discount_codes_audit_update
  after update on public.discount_codes
  for each row execute function public.audit_column_changes('is_active', 'max_uses', 'valid_from', 'valid_until');

revoke execute on function public.discount_codes_guard(), public.discount_codes_after_insert_audit()
  from public, anon, authenticated;

-- ── أعمدة الاشتراك ────────────────────────────────────────────
alter table public.enrollments
  add column discount_code    text check (discount_code is null or discount_code ~ '^[A-Z0-9_-]{3,32}$'),
  add column discount_code_id uuid references public.discount_codes (id) on delete set null;

-- ── إدخال الاشتراك: تطبيق الكود (نسخة موسَّعة من الدالة السابقة) ──
create or replace function public.enrollments_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  c record;
  plan record;
  prog record;
  dc record;
  privileged boolean := (auth.uid() is null or public.has_permission('canManageEnrollments'));
begin
  select * into c from public.child_profiles where id = new.child_id;
  if not found then
    raise exception 'الطفل غير موجود' using errcode = '23514';
  end if;
  if c.guardian_id <> new.guardian_id then
    raise exception 'الطفل لا يتبع ولي الأمر هذا' using errcode = '42501';
  end if;
  if c.archived_at is not null then
    raise exception 'ملف الطفل مؤرشف' using errcode = '23514';
  end if;

  select * into plan from public.program_plans where id = new.plan_id;
  if not found or (not plan.is_active and not privileged) then
    raise exception 'هذه الخطة غير متاحة' using errcode = '23514';
  end if;
  select * into prog from public.programs where id = plan.program_id;
  if (not prog.is_active) and not privileged then
    raise exception 'هذا البرنامج غير متاح' using errcode = '23514';
  end if;

  if public.age_band_for(c.birth_date) is distinct from prog.age_band then
    raise exception 'عمر الطفل لا يناسب الفئة العمرية لهذا البرنامج' using errcode = '23514';
  end if;

  if not privileged then
    new.status := 'pending_payment';
    new.instructor_id := null;
    new.receipt_path := null;
    new.started_at := null;
    new.recording_consent_at := null;
    new.discount_amount := 0;
    new.discount_code_id := null;
  end if;

  -- كود الخصم: يُطبَّع ثم يُتحقق منه بقفل الصف. المعرّف والخصم يُحسبان هنا فقط.
  new.discount_code := nullif(upper(btrim(coalesce(new.discount_code, ''))), '');
  if new.discount_code is null then
    new.discount_code_id := null;
  else
    select * into dc from public.discount_codes where code = new.discount_code for update;
    if not found or not dc.is_active
       or (dc.valid_from is not null and now() < dc.valid_from)
       or (dc.valid_until is not null and now() > dc.valid_until)
       or (dc.max_uses is not null and dc.uses_count >= dc.max_uses) then
      raise exception 'كود الخصم غير صالح أو منتهي' using errcode = '23514';
    end if;
    new.discount_amount := least(
      case when dc.kind = 'percent' then round(plan.price_total * dc.value / 100, 2) else dc.value end,
      plan.price_total);
    new.discount_code_id := dc.id;
    update public.discount_codes set uses_count = uses_count + 1 where id = dc.id;
  end if;

  -- ⚠️ المبلغ يُحسب هنا دائمًا. لا يُقبل أي مبلغ من العميل.
  new.amount := greatest(plan.price_total - new.discount_amount, 0);
  return new;
end;
$$;

-- ── تعديل الاشتراك: الكود وأثره ثابتان (نسخة موسَّعة من الدالة السابقة) ──
create or replace function public.enrollments_before_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  can_confirm boolean := public.has_permission('canConfirmPayments');
  can_manage  boolean := public.has_permission('canManageEnrollments');
begin
  new.updated_at := now();

  if auth.uid() is null then
    return new;  -- الخادم
  end if;

  -- حقول ثابتة لكل أحد (عدا الخادم)
  if new.guardian_id is distinct from old.guardian_id
     or new.child_id is distinct from old.child_id
     or new.plan_id is distinct from old.plan_id
     or new.amount is distinct from old.amount
     or new.discount_code is distinct from old.discount_code
     or new.discount_code_id is distinct from old.discount_code_id
     or new.payment_reference is distinct from old.payment_reference then
    raise exception 'لا يمكن تعديل الولي أو الطفل أو الخطة أو المبلغ أو كود الخصم' using errcode = '42501';
  end if;

  if not (can_confirm or can_manage) then
    -- ولي الأمر
    if new.instructor_id is distinct from old.instructor_id
       or new.discount_amount is distinct from old.discount_amount
       or new.started_at is distinct from old.started_at then
      raise exception 'هذه الحقول تُعدَّل من الإدارة فقط' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if old.status = 'pending_payment' and new.status = 'awaiting_verification' then
        if new.receipt_path is null or new.payment_method is null then
          raise exception 'ارفع الإيصال واختر طريقة الدفع أولًا' using errcode = '23514';
        end if;
      elsif old.status in ('pending_payment', 'awaiting_verification') and new.status = 'cancelled' then
        null;  -- يلغي قبل التأكيد
      else
        raise exception 'لا يمكن تغيير حالة التسجيل بهذه الطريقة' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  -- إداري: تأكيد الدفع يحتاج canConfirmPayments تحديدًا
  if new.status is distinct from old.status and new.status = 'active' and not can_confirm then
    raise exception 'تأكيد الدفع يحتاج صلاحية canConfirmPayments' using errcode = '42501';
  end if;
  if new.status = 'active' and old.status <> 'active' and new.started_at is null then
    new.started_at := now();
  end if;
  return new;
end;
$$;

-- إلغاء اشتراك قبل التأكيد يُرجع استخدام الكود (لا يُحرق على اشتراك لم يتم).
create or replace function public.enrollments_release_discount()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status in ('pending_payment', 'awaiting_verification')
     and new.discount_code_id is not null then
    update public.discount_codes set uses_count = greatest(uses_count - 1, 0)
     where id = new.discount_code_id;
  end if;
  return new;
end;
$$;

create trigger enrollments_release_discount_trg
  after update on public.enrollments
  for each row execute function public.enrollments_release_discount();

revoke execute on function public.enrollments_release_discount() from public, anon, authenticated;
