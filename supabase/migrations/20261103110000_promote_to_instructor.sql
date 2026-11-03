-- ═══════════════════════════════════════════════════════════════
-- ترقية مستخدم إلى مدرب (ذريًا)
-- ═══════════════════════════════════════════════════════════════
-- الغرض: المدرب يسجّل بحساب عادي (ولي أمر)، والإدارة ترقّيه: الدور → instructor وصف في instructors بحالة pending_training.
-- القيود: تحتاج canManageUsers وcanManageInstructors معًا؛ المستهدف ولي أمر بلا أبناء ولا اشتراكات
--   (حتى لا نقطع علاقة أسرة قائمة)؛ والعملية تُسجَّل في سجل التدقيق.
-- الترتيب: بعد 20261103100000. الرجوع: drop function public.promote_to_instructor(uuid, text).
-- ═══════════════════════════════════════════════════════════════

create or replace function public.promote_to_instructor(p_user uuid, p_display_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  target record;
  name_clean text := btrim(coalesce(p_display_name, ''));
  new_id uuid;
begin
  if not (public.has_permission('canManageUsers') and public.has_permission('canManageInstructors')) then
    raise exception 'ليس لديك صلاحية إضافة المدربين' using errcode = '42501';
  end if;
  if char_length(name_clean) not between 2 and 120 then
    raise exception 'اكتب اسم المدرب (من حرفين)' using errcode = '23514';
  end if;

  select * into target from public.user_profiles where id = p_user for update;
  if not found or target.archived_at is not null then
    raise exception 'المستخدم غير موجود' using errcode = '23514';
  end if;
  if target.role is distinct from 'guardian' then
    raise exception 'يمكن ترقية حسابات أولياء الأمور فقط' using errcode = '23514';
  end if;
  if exists (select 1 from public.child_profiles where guardian_id = p_user)
     or exists (select 1 from public.enrollments where guardian_id = p_user) then
    raise exception 'هذا الحساب مرتبط بأبناء أو اشتراكات ولا يُرقّى إلى مدرب' using errcode = '23514';
  end if;

  update public.user_profiles set role = 'instructor' where id = p_user;
  insert into public.instructors (user_id, display_name, status)
  values (p_user, name_clean, 'pending_training')
  returning id into new_id;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (auth.uid(), 'promote_to_instructor', 'instructors', new_id::text, '{}'::jsonb);

  return new_id;
end;
$$;

revoke execute on function public.promote_to_instructor(uuid, text) from public, anon;
grant execute on function public.promote_to_instructor(uuid, text) to authenticated;
