-- ═══════════════════════════════════════════════════════════════
-- عرض مختصر للمنهج (عنوان + هدف) للجميع
-- ═══════════════════════════════════════════════════════════════
-- الغرض: ولي الأمر (والزائر) يرى ما سيتعلمه الطفل قبل الاشتراك، دون كشف نص الجلسة الكامل
--   (الأنشطة والتحديات تبقى للطاقم فقط: سياسة program_sessions لم تتغير).
-- القاعدة: لا يظهر إلا ما اعتُمد (approved) في برنامج مفعّل. المسودات لا تظهر لأحد.
-- الترتيب: بعد 20261103080000. الرجوع: drop function public.program_outline(uuid).
-- ═══════════════════════════════════════════════════════════════

create or replace function public.program_outline(p_program uuid)
returns table (session_position integer, domain public.content_domain, title text, main_goal text)
language sql stable security definer set search_path = public as $$
  select ps.position as session_position, ps.domain, ps.title, ps.main_goal
    from public.program_sessions ps
    join public.programs p on p.id = ps.program_id
   where p.id = p_program and p.is_active and ps.status = 'approved'
   order by ps.position
$$;

revoke execute on function public.program_outline(uuid) from public;
grant execute on function public.program_outline(uuid) to anon, authenticated;
