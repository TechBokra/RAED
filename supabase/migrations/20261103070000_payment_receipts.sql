-- ═══════════════════════════════════════════════════════════════
-- إيصالات الدفع اليدوي: تخزين خاص + قرار الدفع في القاعدة
-- ═══════════════════════════════════════════════════════════════
--
-- الغرض: ولي الأمر يرفع إيصال التحويل، والإداري المخوَّل (canConfirmPayments) يؤكد أو يرفض.
--   (ADR 0004: دفع يدوي فقط، وADR 0007: الإيصالات في Supabase Storage الخاص لا Cloudinary.)
--
-- الأمان:
--   • حاوية `receipts` خاصة، بحد 8 ميجا وأنواع محدودة (صور وPDF).
--   • المسار: {guardian_id}/{enrollment_id}/{ملف}. الرفع والقراءة لصاحب المجلد فقط،
--     والقراءة أيضًا لمن يملك canConfirmPayments. لا تعديل ولا حذف من العميل.
--   • تسليم الإيصال وقرار الدفع عبر دالتين (security definer) تتحققان من الملكية والحالة والصلاحية،
--     وتُشعران الطرف الآخر. المبلغ يُحسب في القاعدة (لا يصل من الواجهة).
--
-- الترتيب: بعد 20261103060000.
-- الرجوع: drop function submit_payment_receipt, admin_decide_payment; drop policy receipts_*; delete حاوية receipts.
-- ═══════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'receipts', 'receipts', false, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

create policy receipts_insert_own on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'receipts'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy receipts_select_own_or_staff on storage.objects
  for select to authenticated
  using (
    bucket_id = 'receipts'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.has_permission('canConfirmPayments')
    )
  );

-- ── تسليم الإيصال (ولي الأمر) ─────────────────────────────────
create or replace function public.submit_payment_receipt(
  p_enrollment uuid,
  p_method text,
  p_path text
) returns void language plpgsql security definer set search_path = public as $$
declare
  e record;
begin
  if auth.uid() is null then
    raise exception 'يجب تسجيل الدخول' using errcode = '42501';
  end if;
  if p_method is null or p_method not in ('instapay', 'vodafone_cash') then
    raise exception 'اختر طريقة الدفع' using errcode = '23514';
  end if;

  select * into e from public.enrollments where id = p_enrollment;
  if not found or e.guardian_id is distinct from auth.uid() then
    raise exception 'الاشتراك غير موجود أو ليس لك' using errcode = '42501';
  end if;
  if e.status is distinct from 'pending_payment' then
    raise exception 'لا يمكن إرسال إيصال لهذا الاشتراك الآن' using errcode = '23514';
  end if;

  -- المسار يجب أن يكون داخل مجلد هذا الولي وهذا الاشتراك، والملف موجود فعلًا.
  if p_path is null
     or char_length(p_path) > 200
     or p_path not like auth.uid()::text || '/' || p_enrollment::text || '/%'
     or p_path like '%..%' then
    raise exception 'مسار الإيصال غير صالح' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'receipts' and o.name = p_path) then
    raise exception 'لم يُرفع الإيصال بعد' using errcode = '23514';
  end if;

  update public.enrollments
     set receipt_path = p_path, payment_method = p_method, status = 'awaiting_verification'
   where id = p_enrollment;

  perform public.notify_staff('canConfirmPayments', 'إيصال دفع جديد',
    'وصل إيصال دفع ويحتاج مراجعة.', '/admin/enrollments');
end;
$$;

-- ── قرار الدفع (الإداري) ──────────────────────────────────────
create or replace function public.admin_decide_payment(
  p_enrollment uuid,
  p_approve boolean,
  p_note text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  e record;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.has_permission('canConfirmPayments') then
    raise exception 'ليس لديك صلاحية تأكيد الدفع' using errcode = '42501';
  end if;

  select * into e from public.enrollments where id = p_enrollment for update;
  if not found or e.status is distinct from 'awaiting_verification' then
    raise exception 'الاشتراك غير موجود أو ليس بانتظار التأكيد' using errcode = '23514';
  end if;

  if p_approve then
    update public.enrollments set status = 'active' where id = p_enrollment;
    perform public.notify_user(e.guardian_id, 'تم تأكيد اشتراكك',
      'استلمنا الدفع وفُعِّل الاشتراك. ستجد مواعيد جلساتك في لوحتك.', '/account');
  else
    update public.enrollments set status = 'pending_payment', receipt_path = null where id = p_enrollment;
    perform public.notify_user(e.guardian_id, 'تعذّر تأكيد الدفع',
      coalesce(note, 'لم نتمكن من تأكيد الإيصال. أعد رفع إيصال واضح أو تواصل مع الدعم.'), '/account');
  end if;
end;
$$;

revoke execute on function public.submit_payment_receipt(uuid, text, text) from public, anon;
revoke execute on function public.admin_decide_payment(uuid, boolean, text) from public, anon;
grant execute on function public.submit_payment_receipt(uuid, text, text) to authenticated;
grant execute on function public.admin_decide_payment(uuid, boolean, text) to authenticated;
