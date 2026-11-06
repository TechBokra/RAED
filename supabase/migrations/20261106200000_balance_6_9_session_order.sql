-- الغرض: إصلاح توازن المحاور في باقات فئة 6–9 (مراجعة 6 نوفمبر).
-- المشكلة: باقتا 12 و36 جلسة لفئة 6–9 كانتا تغطيان النفسي والاجتماعي فقط (الجلسات 1–36)،
-- والمحاور الثلاثة الأخرى تبدأ من 37. الفئات الأخرى متوازنة أصلًا.
-- الحل: إعادة ترتيب جلسات المنهج نفسها بنسبة 3:3:2:2:2 (نفسي، اجتماعي، ديني، صحي، شخصي) في كل 12 جلسة،
-- مع حفظ تسلسل كل محور داخليًا. لا محتوى جديد ولا تغيير في الأسعار أو الخطط.
-- مثال: 12 جلسة = 3/3/2/2/2، و36 = 9/9/6/6/6، و72 = 18/18/12/12/12.

create or replace function public.balance_program_session_order(p_program uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_pattern public.content_domain[] := array[
    'psychological','social','religious','health','personal',
    'psychological','social','religious','health','personal',
    'psychological','social'
  ]::public.content_domain[];
  v_total int;
  v_expected int;
begin
  select count(*) into v_total from public.program_sessions where program_id = p_program;
  -- التوزيع 3:3:2:2:2 يستلزم عددًا من مضاعفات 12، ومحاور بالنسبة نفسها.
  if v_total = 0 or v_total % 12 <> 0 then
    raise exception 'عدد الجلسات % لا يقبل التوزيع 3:3:2:2:2', v_total;
  end if;
  select count(*) into v_expected from (
    select domain from public.program_sessions where program_id = p_program
    group by domain
    having count(*) = v_total / 12 * case domain
      when 'psychological' then 3 when 'social' then 3 else 2 end
  ) ok;
  if v_expected <> 5 then
    raise exception 'توزيع المحاور الحالي لا يطابق 3:3:2:2:2';
  end if;

  create temporary table _new_pos on commit drop as
  with ranked as (
    select id, domain,
           row_number() over (partition by domain order by position) - 1 as k
    from public.program_sessions where program_id = p_program
  ), per_block as (
    select case domain when 'psychological' then 3 when 'social' then 3 else 2 end as n, *
    from ranked
  ), slots as (
    -- مواضع المحور داخل القالب (1..12) بترتيب ظهوره
    select domain, array_agg(i order by i) as pos
    from generate_subscripts(v_pattern, 1) i, lateral (select v_pattern[i] as domain) d
    group by domain
  )
  select b.id, ((b.k / b.n) * 12 + s.pos[(b.k % b.n) + 1])::int as new_position
  from per_block b join slots s using (domain);

  -- UNIQUE(program_id, position) غير مؤجَّل: مرحلتان لتفادي التصادم أثناء النقل.
  update public.program_sessions set position = position + 1000 where program_id = p_program;
  update public.program_sessions s set position = n.new_position
  from _new_pos n where n.id = s.id;
end $$;

revoke execute on function public.balance_program_session_order(uuid) from public, anon, authenticated;

-- التطبيق: كل برنامج فئته 6–9 بتوزيعه الحالي غير المتوازن (نفسي/اجتماعي أولًا) فقط.
do $$
declare r record;
begin
  for r in
    select p.id from public.programs p
    where p.age_band = '6-9'
      and (select count(*) from public.program_sessions s
           where s.program_id = p.id and s.position <= 36
             and s.domain not in ('psychological','social')) = 0
      and (select count(*) from public.program_sessions s where s.program_id = p.id) = 72
  loop
    perform public.balance_program_session_order(r.id);
  end loop;
end $$;
