-- يختبر: إعادة ترتيب منهج 6–9 بنسبة 3:3:2:2:2 تحفظ تسلسل كل محور وتفرض الحدود.
\set ON_ERROR_STOP on
\set QUIET on

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e0001', 'bal-6-9', 'برنامج توازن', '6-9',
   array['psychological','social','religious','health','personal']::public.content_domain[], true);
-- الترتيب القديم: 1–36 نفسي/اجتماعي بالتناوب، ثم ديني/شخصي/صحي بالتناوب
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000e0001', n,
       (case when n <= 36 then (case when n % 2 = 1 then 'psychological' else 'social' end)
             else (array['religious','personal','health'])[(n - 37) % 3 + 1] end)::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now()
from generate_series(1, 72) n;
-- نسجّل ترتيب كل محور القديم لنقارنه بعد النقل
create temp table old_order as
select id, domain, row_number() over (partition by domain order by position) as k
from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e0001';

select t.as_service();
select public.balance_program_session_order('00000000-0000-0000-0000-0000000e0001');

create temp table cnt as
select domain,
       count(*) filter (where position <= 12) c12,
       count(*) filter (where position <= 36) c36,
       count(*) c72
from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e0001' group by domain;

select t.ok((select c12 = 3 and c36 = 9 and c72 = 18 from cnt where domain = 'psychological'), 'نفسي 3/9/18');
select t.ok((select c12 = 3 and c36 = 9 and c72 = 18 from cnt where domain = 'social'), 'اجتماعي 3/9/18');
select t.ok((select bool_and(c12 = 2 and c36 = 6 and c72 = 12) from cnt where domain in ('religious','health','personal')), 'ديني وصحي وشخصي 2/6/12');
select t.ok((select count(distinct position) = 72 and min(position) = 1 and max(position) = 72
             from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e0001'), 'المواضع 1..72 فريدة بلا فجوات');
select t.ok((select bool_and(o.k = n.k) from old_order o join (
               select id, row_number() over (partition by domain order by position) k
               from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e0001') n using (id)),
            'تسلسل كل محور محفوظ');

-- التكرار لا يغيّر شيئًا
create temp table before as select id, position from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e0001';
select public.balance_program_session_order('00000000-0000-0000-0000-0000000e0001');
select t.ok((select bool_and(b.position = s.position) from before b join public.program_sessions s using (id)), 'التكرار آمن (idempotent)');

-- يرفض توزيعًا لا يطابق النسبة
insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e0002', 'bal-bad', 'برنامج غير متوازن', '10-12', array['psychological']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal)
select '00000000-0000-0000-0000-0000000e0002', n, 'psychological', 'ج' || n, 'هدف' from generate_series(1, 12) n;
do $$ begin
  perform public.balance_program_session_order('00000000-0000-0000-0000-0000000e0002');
  raise notice 'FAIL: لم يرفض توزيعًا غير 3:3:2:2:2';
exception when raise_exception then
  if sqlerrm like '%3:3:2:2:2%' then raise notice 'ok - يرفض توزيعًا غير 3:3:2:2:2';
  else raise notice 'FAIL: رسالة غير متوقعة %', sqlerrm; end if;
end $$;

-- لا يستدعيها غير الخدمة
select t.as_anon();
select t.denied($$select public.balance_program_session_order('00000000-0000-0000-0000-0000000e0001')$$, 'الزائر لا يعيد الترتيب');
select t.as_user('00000000-0000-0000-0000-0000000e00aa');
select t.denied($$select public.balance_program_session_order('00000000-0000-0000-0000-0000000e0001')$$, 'المستخدم لا يعيد الترتيب');
