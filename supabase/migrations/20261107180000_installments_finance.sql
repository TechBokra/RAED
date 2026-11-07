-- الغرض: دفع الاشتراك على أقساط تحددها الإدارة، وإعدادات المال (مهلة التأخر، أجر المدرب والمشرف، مزوّد الدفع) تُدار من اللوحة، وتهيئة بوابة XPay (غير مفعّلة).
-- الفكرة: لكل اشتراك صفوف أقساط (صف واحد للدفع الكامل). القسط الأول يتبع مسار الإيصال القائم للاشتراك ويفعّله، والباقي بإيصال مستقل أو ببوابة لاحقًا؛ والنماذج لقطة وقت الاشتراك فلا يغيّر تعديلها اشتراكًا قائمًا.
-- الأمان: لا كتابة مباشرة من العميل على الأقساط؛ المبالغ تُحسب في القاعدة من مبلغ الاشتراك بعد الخصم؛ دالة تسجيل دفع البوابة للخدمة فقط وتقارن المبلغ وتمنع تكرار الحدث؛ المفاتيح السرية في بيئة Vercel لا في القاعدة.
-- الرجوع: drop function process_installment_reminders(), record_gateway_installment_payment(...), admin_decide_installment(...), submit_installment_receipt(...), admin_set_finance_setting(...), available_installment_schemes();
--   drop table payment_events, enrollment_installments, installment_schemes; alter table enrollments drop column installment_scheme_id; alter table discount_codes drop column max_per_guardian; واستعادة admin_kpis من 20261106230000.

-- ── ١) دوال مساعدة ────────────────────────────────────────────
create or replace function public.installment_percents_ok(p numeric[])
returns boolean language sql immutable as $$
  select p is not null
     and cardinality(p) between 2 and 6
     and (select bool_and(x > 0 and x < 100) from unnest(p) x)
     and (select sum(x) from unnest(p) x) = 100;
$$;

-- تقسيم المبلغ: كل قسط بنسبته مقرَّبًا لقرشين، والأخير يمتص الفرق فيصير المجموع مطابقًا دائمًا.
create or replace function public.split_installments(
  p_total numeric, p_percents numeric[], p_first date, p_interval integer
) returns table (seq integer, amount numeric, due_on date)
language plpgsql immutable as $$
declare
  n integer := cardinality(p_percents);
  acc numeric := 0;
  a numeric;
  i integer;
begin
  for i in 1..n loop
    if i < n then a := round(p_total * p_percents[i] / 100, 2); acc := acc + a;
    else a := p_total - acc;
    end if;
    seq := i; amount := a; due_on := p_first + (i - 1) * p_interval;
    return next;
  end loop;
end;
$$;

-- ── ٢) نماذج التقسيط (تُدار من الإدارة) ───────────────────────
create table public.installment_schemes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(btrim(name)) between 2 and 60),
  percents      numeric(5, 2)[] not null check (public.installment_percents_ok(percents)),
  interval_days integer not null default 30 check (interval_days between 7 and 120),
  is_active     boolean not null default true,
  sort_order    integer not null default 0,
  created_by    uuid references public.user_profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index installment_schemes_created_by_idx on public.installment_schemes (created_by);
create trigger installment_schemes_touch before update on public.installment_schemes
  for each row execute function public.touch_updated_at();
alter table public.installment_schemes enable row level security;
create policy installment_schemes_admin_all on public.installment_schemes
  for all to authenticated
  using (public.has_permission('canManageSettings'))
  with check (public.has_permission('canManageSettings'));
create trigger installment_schemes_audit_update
  after update on public.installment_schemes
  for each row execute function public.audit_column_changes('name', 'percents', 'interval_days', 'is_active');

-- ── ٣) أقساط الاشتراك ─────────────────────────────────────────
create table public.enrollment_installments (
  id                uuid primary key default gen_random_uuid(),
  enrollment_id     uuid not null references public.enrollments (id) on delete cascade,
  seq               integer not null check (seq between 1 and 6),
  amount            numeric(10, 2) not null check (amount >= 0),
  due_on            date not null,
  status            text not null default 'pending'
                    check (status in ('pending', 'awaiting_verification', 'paid', 'cancelled')),
  payment_method    text,
  receipt_path      text,
  provider          text not null default 'manual' check (provider in ('manual', 'xpay')),
  provider_ref      text unique,
  paid_at           timestamptz,
  confirmed_by      uuid references public.user_profiles (id) on delete set null,
  reminder_sent_on  date,
  overdue_notified_on date,
  caused_pause      boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (enrollment_id, seq)
);
create index enrollment_installments_due_idx on public.enrollment_installments (due_on) where status = 'pending';
create index enrollment_installments_confirmed_by_idx on public.enrollment_installments (confirmed_by);
create trigger enrollment_installments_touch before update on public.enrollment_installments
  for each row execute function public.touch_updated_at();
alter table public.enrollment_installments enable row level security;

create policy enrollment_installments_select on public.enrollment_installments
  for select to authenticated
  using (
    exists (select 1 from public.enrollments e
             where e.id = enrollment_id and e.guardian_id = (select auth.uid()))
    or public.has_permission('canConfirmPayments')
    or public.has_permission('canManageEnrollments')
  );
-- لا سياسات كتابة: كل التغيير عبر المُشغِّلات والدوال (security definer).

-- ── ٤) أحداث البوابة (للتشخيص ومنع التكرار) ───────────────────
create table public.payment_events (
  id             uuid primary key default gen_random_uuid(),
  event_id       text not null unique,
  event_type     text not null,
  installment_id uuid references public.enrollment_installments (id) on delete set null,
  outcome        text not null,
  payload        jsonb,
  created_at     timestamptz not null default now()
);
create index payment_events_installment_idx on public.payment_events (installment_id);
alter table public.payment_events enable row level security;
create policy payment_events_select on public.payment_events
  for select to authenticated using (public.has_permission('canConfirmPayments'));

-- لا كتابة مباشرة من العميل على الأقساط وأحداث البوابة (القراءة فقط عبر RLS).
revoke insert, update, delete on public.enrollment_installments, public.payment_events from anon, authenticated;
revoke all on public.payment_events, public.enrollment_installments from anon;

-- ── ٥) أعمدة الاشتراك والكود ──────────────────────────────────
alter table public.enrollments
  add column installment_scheme_id uuid references public.installment_schemes (id) on delete set null;
create index enrollments_scheme_idx on public.enrollments (installment_scheme_id);

alter table public.discount_codes
  add column max_per_guardian integer default 1 check (max_per_guardian is null or max_per_guardian > 0);

-- ── ٦) إعدادات المال (تُدار من اللوحة) ────────────────────────
-- installments.config و payments.config عامة القراءة (قيم غير حساسة)، و finance.costs للإداريين فقط.
create or replace function public.installments_config()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('enabled', false, 'graceDays', 7, 'remindDaysBefore', 3, 'autoPause', false)
         || coalesce((select value from public.site_settings where key = 'installments.config'), '{}'::jsonb);
$$;

create or replace function public.admin_set_finance_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_public boolean;
begin
  if auth.uid() is null or not public.has_permission('canManageSettings') then
    raise exception 'ليست لديك صلاحية إدارة الإعدادات.' using errcode = '42501';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' then
    raise exception 'قيمة الإعداد غير صالحة.' using errcode = '23514';
  end if;

  if p_key = 'installments.config' then
    v_public := true;
    if jsonb_typeof(p_value -> 'enabled') is distinct from 'boolean'
       or jsonb_typeof(p_value -> 'autoPause') is distinct from 'boolean'
       or jsonb_typeof(p_value -> 'graceDays') is distinct from 'number'
       or jsonb_typeof(p_value -> 'remindDaysBefore') is distinct from 'number'
       or (p_value ->> 'graceDays')::numeric not between 0 and 60
       or (p_value ->> 'remindDaysBefore')::numeric not between 0 and 30
       or (p_value ->> 'graceDays')::numeric <> trunc((p_value ->> 'graceDays')::numeric)
       or (p_value ->> 'remindDaysBefore')::numeric <> trunc((p_value ->> 'remindDaysBefore')::numeric) then
      raise exception 'قيم الأقساط غير صالحة.' using errcode = '23514';
    end if;
  elsif p_key = 'payments.config' then
    v_public := true;
    if (p_value ->> 'provider') not in ('manual', 'xpay')
       or jsonb_typeof(p_value -> 'methods') is distinct from 'array' then
      raise exception 'إعدادات بوابة الدفع غير صالحة.' using errcode = '23514';
    end if;
  elsif p_key = 'finance.costs' then
    v_public := false;
    if jsonb_typeof(p_value -> 'trainerSessionRate') is distinct from 'number'
       or jsonb_typeof(p_value -> 'supervisorSessionRate') is distinct from 'number'
       or (p_value ->> 'trainerSessionRate')::numeric not between 0 and 100000
       or (p_value ->> 'supervisorSessionRate')::numeric not between 0 and 100000 then
      raise exception 'قيم التكلفة غير صالحة.' using errcode = '23514';
    end if;
  else
    raise exception 'مفتاح إعداد غير مسموح.' using errcode = '23514';
  end if;

  insert into public.site_settings (key, value, is_public, updated_by, updated_at)
  values (p_key, p_value, v_public, auth.uid(), now())
  on conflict (key) do update
    set value = excluded.value, is_public = excluded.is_public,
        updated_by = excluded.updated_by, updated_at = excluded.updated_at;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'update', 'site_settings', p_key, jsonb_build_object('key', p_key));
end;
$$;

-- النماذج المتاحة لولي الأمر: فارغة ما لم يُفعَّل التقسيط من الإعدادات.
create or replace function public.available_installment_schemes()
returns table (id uuid, name text, percents numeric[], interval_days integer)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.percents::numeric[], s.interval_days
    from public.installment_schemes s
   where s.is_active and (public.installments_config() ->> 'enabled')::boolean
   order by s.sort_order, cardinality(s.percents), s.name;
$$;

-- ── ٧) مُشغِّلات الاشتراك ─────────────────────────────────────
-- (أ) النموذج المختار يجب أن يكون متاحًا (مفعّل والتقسيط مفتوح).
create or replace function public.enrollments_scheme_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.installment_scheme_id is not null and auth.uid() is not null then
    if not exists (select 1 from public.available_installment_schemes() a where a.id = new.installment_scheme_id) then
      raise exception 'الدفع على أقساط غير متاح حاليًا' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger enrollments_scheme_check_trg
  before insert on public.enrollments
  for each row execute function public.enrollments_scheme_check();

-- (ب) النموذج لا يتغير بعد الإنشاء (يعدّله الخادم/الإدارة عبر الدوال فقط).
create or replace function public.enrollments_scheme_immutable()
returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and new.installment_scheme_id is distinct from old.installment_scheme_id then
    raise exception 'لا يمكن تغيير نموذج التقسيط بعد الاشتراك' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger enrollments_scheme_immutable_trg
  before update on public.enrollments
  for each row execute function public.enrollments_scheme_immutable();

-- (ج) حد استخدام الكود لكل ولي أمر (الافتراضي مرة واحدة). يُرفض الإدخال كله فيُرجَع حجز العدّاد معه.
create or replace function public.enrollments_discount_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  lim integer;
begin
  if new.discount_code_id is null then return new; end if;
  select max_per_guardian into lim from public.discount_codes where id = new.discount_code_id;
  if lim is not null and (
       select count(*) from public.enrollments e
        where e.guardian_id = new.guardian_id and e.discount_code_id = new.discount_code_id
          and e.status <> 'cancelled') >= lim then
    raise exception 'كود الخصم غير صالح أو منتهي' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger enrollments_discount_limit_trg
  before insert on public.enrollments
  for each row execute function public.enrollments_discount_limit();

-- (د) توليد الأقساط بعد الإدخال (المبلغ بعد الخصم حُسب في المُشغِّل السابق).
create or replace function public.enrollments_make_installments()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  sch record;
  has_scheme boolean := false;
  today date := (now() at time zone 'Africa/Cairo')::date;
  r record;
begin
  if new.installment_scheme_id is not null then
    select * into sch from public.installment_schemes where id = new.installment_scheme_id;
    has_scheme := found;
  end if;

  if not has_scheme or new.amount <= 0 then
    insert into public.enrollment_installments (enrollment_id, seq, amount, due_on, status, paid_at)
    values (new.id, 1, new.amount, today,
            case when new.status = 'active' then 'paid' else 'pending' end,
            case when new.status = 'active' then now() end);
  else
    for r in select * from public.split_installments(new.amount, sch.percents::numeric[], today, sch.interval_days) loop
      insert into public.enrollment_installments (enrollment_id, seq, amount, due_on, status, paid_at)
      values (new.id, r.seq, r.amount, r.due_on,
              case when r.seq = 1 and new.status = 'active' then 'paid' else 'pending' end,
              case when r.seq = 1 and new.status = 'active' then now() end);
    end loop;
  end if;
  return new;
end;
$$;
create trigger enrollments_make_installments_trg
  after insert on public.enrollments
  for each row execute function public.enrollments_make_installments();

-- (هـ) مزامنة القسط الأول مع مسار الإيصال القائم للاشتراك، وإلغاء المتبقي عند الإلغاء.
create or replace function public.enrollments_sync_installments()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is not distinct from old.status then return new; end if;

  if new.status = 'awaiting_verification' and old.status = 'pending_payment' then
    update public.enrollment_installments
       set status = 'awaiting_verification', payment_method = new.payment_method, receipt_path = new.receipt_path
     where enrollment_id = new.id and seq = 1 and status = 'pending';
  elsif new.status = 'pending_payment' and old.status = 'awaiting_verification' then
    update public.enrollment_installments
       set status = 'pending', receipt_path = null
     where enrollment_id = new.id and seq = 1 and status = 'awaiting_verification';
  elsif new.status = 'active' and old.status in ('pending_payment', 'awaiting_verification') then
    update public.enrollment_installments
       set status = 'paid', paid_at = now(), confirmed_by = auth.uid(),
           payment_method = coalesce(new.payment_method, payment_method)
     where enrollment_id = new.id and seq = 1 and status in ('pending', 'awaiting_verification');
  elsif new.status = 'cancelled' then
    update public.enrollment_installments
       set status = 'cancelled'
     where enrollment_id = new.id and status in ('pending', 'awaiting_verification');
  end if;
  return new;
end;
$$;
create trigger enrollments_sync_installments_trg
  after update on public.enrollments
  for each row execute function public.enrollments_sync_installments();

-- ── ٨) الدوال ─────────────────────────────────────────────────
-- تسليم إيصال قسط لاحق (ولي الأمر). القسط الأول يمر بمسار إيصال الاشتراك نفسه.
create or replace function public.submit_installment_receipt(p_installment uuid, p_method text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare
  i record;
  e record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found then
    raise exception 'القسط غير موجود أو ليس لك' using errcode = '42501';
  end if;
  select * into e from public.enrollments where id = i.enrollment_id;
  if e.guardian_id is distinct from auth.uid() then
    raise exception 'القسط غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if i.seq = 1 or e.status not in ('active', 'paused') or i.status <> 'pending' then
    raise exception 'لا يمكن إرسال إيصال لهذا القسط الآن' using errcode = '23514';
  end if;
  if p_path is null or char_length(p_path) > 200
     or p_path not like auth.uid()::text || '/' || e.id::text || '/%' or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  update public.enrollment_installments
     set status = 'awaiting_verification', payment_method = p_method, receipt_path = p_path
   where id = p_installment;
  perform public.notify_staff('canConfirmPayments', 'إيصال قسط جديد',
    'وصل إيصال قسط ويحتاج مراجعة.', '/admin/enrollments');
end;
$$;

-- قرار الإداري على قسط لاحق. القبول يفكّ إيقافًا سببه التأخر إن لم يبقَ قسط متأخر آخر سبّبه.
create or replace function public.admin_decide_installment(p_installment uuid, p_approve boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  i record;
  e record;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;
  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found or i.status <> 'awaiting_verification' or i.seq = 1 then
    raise exception 'القسط غير موجود أو ليس بانتظار التأكيد' using errcode = '23514';
  end if;
  select * into e from public.enrollments where id = i.enrollment_id for update;

  if p_approve then
    update public.enrollment_installments
       set status = 'paid', paid_at = now(), confirmed_by = auth.uid(), caused_pause = false
     where id = p_installment;
    if i.caused_pause and e.status = 'paused'
       and not exists (select 1 from public.enrollment_installments o
                        where o.enrollment_id = e.id and o.id <> i.id and o.caused_pause and o.status <> 'paid') then
      update public.enrollments set status = 'active' where id = e.id;
    end if;
    perform public.notify_user(e.guardian_id, 'تم تأكيد القسط',
      'استلمنا القسط رقم ' || i.seq || ' وشكرًا لك.', '/account/enrollments/' || e.id);
  else
    update public.enrollment_installments
       set status = 'pending', receipt_path = null where id = p_installment;
    perform public.notify_user(e.guardian_id, 'تعذّر تأكيد القسط',
      coalesce(note, 'لم نتمكن من تأكيد الإيصال. أعد رفع إيصال واضح أو تواصل مع الدعم.'),
      '/account/enrollments/' || e.id);
  end if;
end;
$$;

-- مهمة يومية (للخدمة): تذكير قبل الاستحقاق، وتنبيه عند التأخر، وإيقاف اختياري بعد المهلة.
create or replace function public.process_installment_reminders()
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cfg jsonb := public.installments_config();
  today date := (now() at time zone 'Africa/Cairo')::date;
  grace integer := (cfg ->> 'graceDays')::integer;
  remind integer := (cfg ->> 'remindDaysBefore')::integer;
  auto_pause boolean := (cfg ->> 'autoPause')::boolean;
  r record;
  n_remind integer := 0;
  n_late integer := 0;
  n_pause integer := 0;
begin
  -- تذكير (مرة واحدة لكل قسط) للأقساط اللاحقة فقط؛ الأول يُدفع عند الاشتراك.
  for r in
    select i.id, i.seq, i.amount, i.due_on, e.id as enrollment_id, e.guardian_id
      from public.enrollment_installments i
      join public.enrollments e on e.id = i.enrollment_id
     where i.status = 'pending' and i.seq > 1 and e.status in ('active', 'paused')
       and i.reminder_sent_on is null
       and i.due_on > today and i.due_on <= today + remind
     for update of i skip locked
  loop
    perform public.notify_user(r.guardian_id, 'موعد قسط قريب',
      'القسط رقم ' || r.seq || ' بقيمة ' || r.amount || ' جنيه يستحق يوم ' || to_char(r.due_on, 'YYYY-MM-DD') || '.',
      '/account/enrollments/' || r.enrollment_id);
    update public.enrollment_installments set reminder_sent_on = today where id = r.id;
    n_remind := n_remind + 1;
  end loop;

  -- تأخر: تنبيه ولي الأمر والإدارة مرة واحدة عند أول يوم تأخر.
  for r in
    select i.id, i.seq, i.due_on, e.id as enrollment_id, e.guardian_id
      from public.enrollment_installments i
      join public.enrollments e on e.id = i.enrollment_id
     where i.status in ('pending', 'awaiting_verification') and i.seq > 1 and e.status in ('active', 'paused')
       and i.status = 'pending' and i.overdue_notified_on is null and i.due_on < today
     for update of i skip locked
  loop
    perform public.notify_user(r.guardian_id, 'قسط متأخر',
      'القسط رقم ' || r.seq || ' تجاوز موعده. ادفعه وارفع الإيصال من صفحة الاشتراك لتستمر الجلسات دون انقطاع.',
      '/account/enrollments/' || r.enrollment_id);
    perform public.notify_staff('canConfirmPayments', 'قسط متأخر',
      'قسط متأخر على اشتراك ويحتاج متابعة.', '/admin/enrollments');
    update public.enrollment_installments set overdue_notified_on = today where id = r.id;
    n_late := n_late + 1;
  end loop;

  -- إيقاف اختياري بعد انقضاء المهلة (لا يحدث إلا إن فعّلته الإدارة).
  if auto_pause then
    for r in
      select distinct on (e.id) i.id, e.id as enrollment_id, e.guardian_id
        from public.enrollment_installments i
        join public.enrollments e on e.id = i.enrollment_id
       where i.status = 'pending' and i.seq > 1 and e.status = 'active' and i.due_on + grace < today
       order by e.id, i.due_on
    loop
      update public.enrollments set status = 'paused' where id = r.enrollment_id;
      update public.enrollment_installments set caused_pause = true
       where enrollment_id = r.enrollment_id and status = 'pending' and seq > 1 and due_on + grace < today;
      perform public.notify_user(r.guardian_id, 'أُوقف الاشتراك مؤقتًا',
        'أُوقف اشتراكك مؤقتًا لتأخر قسط. يعود تلقائيًا فور تأكيد دفعه.',
        '/account/enrollments/' || r.enrollment_id);
      n_pause := n_pause + 1;
    end loop;
  end if;

  return jsonb_build_object('reminded', n_remind, 'late', n_late, 'paused', n_pause);
end;
$$;

-- تسجيل دفع من البوابة (للخدمة فقط): يمنع تكرار الحدث، ويطابق المبلغ بالقرش، ويفعّل أو يؤكد القسط.
create or replace function public.record_gateway_installment_payment(
  p_event_id text, p_event_type text, p_installment uuid,
  p_amount_minor bigint, p_session_id text, p_payload jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  i record;
  e record;
  v_outcome text;
begin
  if auth.uid() is not null then
    raise exception 'للخدمة فقط' using errcode = '42501';
  end if;
  if exists (select 1 from public.payment_events where event_id = p_event_id) then
    return jsonb_build_object('outcome', 'duplicate');
  end if;

  select * into i from public.enrollment_installments where id = p_installment for update;
  if not found then
    insert into public.payment_events (event_id, event_type, outcome, payload)
    values (p_event_id, p_event_type, 'installment_not_found', p_payload);
    return jsonb_build_object('outcome', 'installment_not_found');
  end if;
  select * into e from public.enrollments where id = i.enrollment_id for update;

  if p_event_type <> 'checkout.session.completed' then
    v_outcome := 'ignored_event';
  elsif i.status in ('paid', 'cancelled') then
    v_outcome := 'already_settled';
  elsif p_amount_minor is distinct from (i.amount * 100)::bigint then
    v_outcome := 'amount_mismatch';
  else
    v_outcome := 'paid';
    if i.seq = 1 then
      -- التفعيل يمر بمزامنة القسط الأول (تعلّم مدفوعًا) ثم تُوسَم بيانات البوابة.
      update public.enrollments set status = 'active' where id = e.id and status in ('pending_payment', 'awaiting_verification');
      update public.enrollment_installments
         set provider = 'xpay', provider_ref = nullif(p_session_id, ''), status = 'paid',
             paid_at = coalesce(paid_at, now())
       where id = i.id;
    else
      update public.enrollment_installments
         set status = 'paid', provider = 'xpay', provider_ref = nullif(p_session_id, ''),
             paid_at = now(), caused_pause = false
       where id = i.id;
      if i.caused_pause and e.status = 'paused'
         and not exists (select 1 from public.enrollment_installments o
                          where o.enrollment_id = e.id and o.id <> i.id and o.caused_pause and o.status <> 'paid') then
        update public.enrollments set status = 'active' where id = e.id;
      end if;
    end if;
    perform public.notify_user(e.guardian_id, 'تم استلام دفعتك',
      'استلمنا دفعتك بنجاح وشكرًا لك.', '/account/enrollments/' || e.id);
  end if;

  insert into public.payment_events (event_id, event_type, installment_id, outcome, payload)
  values (p_event_id, p_event_type, i.id, v_outcome, p_payload);
  return jsonb_build_object('outcome', v_outcome);
end;
$$;

revoke execute on function public.installments_config() from public, anon, authenticated;
revoke execute on function public.enrollments_scheme_check(), public.enrollments_discount_limit(),
  public.enrollments_make_installments(), public.enrollments_sync_installments() from public, anon, authenticated;
revoke execute on function public.process_installment_reminders() from public, anon, authenticated;
revoke execute on function public.record_gateway_installment_payment(text, text, uuid, bigint, text, jsonb) from public, anon, authenticated;
revoke execute on function public.submit_installment_receipt(uuid, text, text) from public, anon;
revoke execute on function public.admin_decide_installment(uuid, boolean, text) from public, anon;
revoke execute on function public.admin_set_finance_setting(text, jsonb) from public, anon;
revoke execute on function public.available_installment_schemes() from public, anon;
grant execute on function public.submit_installment_receipt(uuid, text, text) to authenticated;
grant execute on function public.admin_decide_installment(uuid, boolean, text) to authenticated;
grant execute on function public.admin_set_finance_setting(text, jsonb) to authenticated;
grant execute on function public.available_installment_schemes() to authenticated;

-- ── ٩) اشتراكات سابقة: قسط واحد يطابق حالتها ──────────────────
insert into public.enrollment_installments (enrollment_id, seq, amount, due_on, status, payment_method, receipt_path, paid_at)
select e.id, 1, e.amount, (e.created_at at time zone 'Africa/Cairo')::date,
       case e.status when 'pending_payment' then 'pending'
                     when 'awaiting_verification' then 'awaiting_verification'
                     when 'cancelled' then 'cancelled'
                     else 'paid' end,
       e.payment_method,
       case when e.status = 'awaiting_verification' then e.receipt_path end,
       case when e.status in ('active', 'paused', 'completed') then coalesce(e.started_at, e.updated_at) end
  from public.enrollments e
 where not exists (select 1 from public.enrollment_installments i where i.enrollment_id = e.id);

-- ── ١٠) مؤشرات الأداء: الإيراد من الأقساط المؤكدة فعلًا ───────
-- نفس الدالة السابقة (20261106230000) مع تغيير كتلة money فقط: المؤكد = أقساط مدفوعة، وتُضاف متأخرات الأقساط.
create or replace function public.admin_kpis()
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_paid constant text[] := array['active', 'paused', 'completed'];
  v_today constant date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.has_permission('canViewReports') then
    raise exception 'غير مصرّح' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'generated_at', now(),
    'people', jsonb_build_object(
      'guardians',     (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'guardians_7d',  (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '7 days'),
      'guardians_30d', (select count(*) from public.user_profiles where role = 'guardian' and created_at >= now() - interval '30 days'),
      'children',      (select count(*) from public.child_profiles where archived_at is null),
      'children_30d',  (select count(*) from public.child_profiles where created_at >= now() - interval '30 days')),
    'funnel', jsonb_build_object(
      'guardians',  (select count(*) from public.user_profiles where role = 'guardian' and archived_at is null),
      'with_child', (select count(distinct guardian_id) from public.child_profiles where archived_at is null),
      'intro',      (select count(distinct guardian_id) from public.intro_sessions),
      'enrolled',   (select count(distinct guardian_id) from public.enrollments where status <> 'cancelled'),
      'paid',       (select count(distinct guardian_id) from public.enrollments where status::text = any (v_paid))),
    'money', jsonb_build_object(
      'confirmed_30d',   coalesce((select sum(amount) from public.enrollment_installments
                                    where status = 'paid' and paid_at >= now() - interval '30 days'), 0),
      'confirmed_total', coalesce((select sum(amount) from public.enrollment_installments where status = 'paid'), 0),
      'awaiting',        coalesce((select sum(amount) from public.enrollment_installments where status = 'awaiting_verification'), 0),
      'overdue',         coalesce((select sum(i.amount) from public.enrollment_installments i
                                    join public.enrollments e on e.id = i.enrollment_id
                                   where i.status = 'pending' and i.seq > 1 and i.due_on < v_today
                                     and e.status in ('active', 'paused')), 0)),
    'sessions', jsonb_build_object(
      'completed_30d',        (select count(*) from public.sessions where status = 'completed' and scheduled_at >= now() - interval '30 days'),
      'missed_student_30d',   (select count(*) from public.sessions where status = 'missed_student' and scheduled_at >= now() - interval '30 days'),
      'missed_instructor_30d',(select count(*) from public.sessions where status = 'missed_instructor' and scheduled_at >= now() - interval '30 days'),
      'cancelled_30d',        (select count(*) from public.sessions where status = 'cancelled' and scheduled_at >= now() - interval '30 days'),
      'upcoming_7d',          (select count(*) from public.sessions where status in ('scheduled', 'confirmed')
                                and scheduled_at > now() and scheduled_at <= now() + interval '7 days')),
    'engagement', jsonb_build_object(
      'active_children',  (select count(distinct child_id) from public.enrollments where status = 'active'),
      'answered_7d',      (select count(*) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days'),
      'answering_7d',     (select count(distinct child_id) from public.challenge_assignments where status = 'answered' and answered_at >= now() - interval '7 days')),
    'satisfaction', jsonb_build_object(
      'feedback_30d',     (select count(*) from public.session_feedback where created_at >= now() - interval '30 days'),
      'understanding',    (select round(avg(understanding)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'comfort',          (select round(avg(comfort)::numeric, 2) from public.session_feedback where created_at >= now() - interval '30 days'),
      'wants_continue',   (select count(*) from public.session_feedback where wants_to_continue and created_at >= now() - interval '30 days')),
    'ads', jsonb_build_object(
      'impressions_30d',  coalesce((select sum(impressions) from public.ad_stats_daily where day >= current_date - 30), 0),
      'clicks_30d',       coalesce((select sum(clicks) from public.ad_stats_daily where day >= current_date - 30), 0)));
end;
$$;
revoke all on function public.admin_kpis() from public, anon;
grant execute on function public.admin_kpis() to authenticated;
