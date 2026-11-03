-- ═══════════════════════════════════════════════════════════════
-- تعيين المدرب لاشتراك نشط
-- ═══════════════════════════════════════════════════════════════
-- الغرض: الإداري (canManageEnrollments) يعيّن مدربًا معتمدًا لاشتراك. الدالة تفعل ذلك كله ذريًا:
--   • تتحقق أن الاشتراك نشط وأن المدرب نشط ومعتمد لمجالات البرنامج وفئته (instructor_accredited_for_plan).
--   • تضبط المدرب في الاشتراك وفي جلساته غير المنتهية (وتجعل الجلسات المعلّقة «مجدولة»).
--   • تُشعر المدرب وولي الأمر.
-- الترتيب: بعد 20261103090000. الرجوع: drop function public.assign_instructor(uuid, uuid).
-- ═══════════════════════════════════════════════════════════════

create or replace function public.assign_instructor(p_enrollment uuid, p_instructor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  e record;
  i record;
begin
  if not public.has_permission('canManageEnrollments') then
    raise exception 'ليس لديك صلاحية تعيين المدربين' using errcode = '42501';
  end if;

  select * into e from public.enrollments where id = p_enrollment for update;
  if not found or e.status is distinct from 'active' then
    raise exception 'الاشتراك غير نشط' using errcode = '23514';
  end if;

  select * into i from public.instructors where id = p_instructor;
  if not found or not coalesce(public.instructor_accredited_for_plan(p_instructor, e.plan_id), false) then
    raise exception 'المدرب غير نشط أو غير معتمد لمجالات هذا البرنامج وفئته العمرية' using errcode = '23514';
  end if;

  update public.enrollments set instructor_id = p_instructor where id = p_enrollment;

  update public.sessions
     set instructor_id = p_instructor,
         status = case when status = 'pending' then 'scheduled'::public.session_status else status end
   where enrollment_id = p_enrollment
     and status in ('pending', 'scheduled', 'confirmed', 'unscheduled');

  perform public.notify_user(i.user_id, 'تعيين جديد',
    'تم تعيينك لمتابعة طفل جديد. ستجد جلساته في لوحتك.', '/instructor');
  perform public.notify_user(e.guardian_id, 'تم تعيين المدرب',
    'عُيّن مدرب لابنك. ستجد مواعيد الجلسات في لوحتك.', '/account');
end;
$$;

revoke execute on function public.assign_instructor(uuid, uuid) from public, anon;
grant execute on function public.assign_instructor(uuid, uuid) to authenticated;
