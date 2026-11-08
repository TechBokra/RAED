-- اختبارات: محاكاة رحلة طفل كاملة عبر خطة 12 جلسة (جلسة أسبوعيًا) + مؤشرات صحة المخزون.
-- يحرس ترتيب الإسناد (تحدي الجلسة الحالية ← الماضي الأقرب ← غير المرتبط ← القادم الأقرب)
-- وعدم التكرار وعدم القفز لجلسة لم تُعقد قبل أن تنفد الجلسات الماضية.
\set ON_ERROR_STOP on
\set QUIET on

select t.as_service();

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000f0001', 'g1@example.test', '{"full_name":"ولي أمر"}'),
  ('00000000-0000-0000-0000-0000000f0003', 'i1@example.test', '{"full_name":"مدرب"}'),
  ('00000000-0000-0000-0000-0000000f0004', 'cm@example.test', '{}');
update public.user_profiles set role = 'instructor' where id = '00000000-0000-0000-0000-0000000f0003';
insert into public.admin_roles (id, name, permissions) values
  ('00000000-0000-0000-0000-00000000b0b1', 'محتوى', array['canManageContent']);
update public.user_profiles set role = 'general_supervisor', admin_role_id = '00000000-0000-0000-0000-00000000b0b1'
  where id = '00000000-0000-0000-0000-0000000f0004';

insert into public.child_profiles (id, guardian_id, full_name, birth_date) values
  ('00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000f0001', 'طفل', (current_date - interval '7 years 3 months')::date);
insert into public.instructors (id, user_id, display_name, status) values
  ('00000000-0000-0000-0000-0000000b1001', '00000000-0000-0000-0000-0000000f0003', 'مدرب', 'active');

insert into public.programs (id, slug, name, age_band, domains, is_active) values
  ('00000000-0000-0000-0000-0000000e1001', 'journey-6-9', 'برنامج الرحلة', '6-9', array['psychological', 'social']::public.content_domain[], true);
insert into public.program_sessions (program_id, position, domain, title, main_goal, status, approved_at)
select '00000000-0000-0000-0000-0000000e1001', n, case when n % 2 = 0 then 'social' else 'psychological' end::public.content_domain,
       'جلسة ' || n, 'هدف ' || n, 'approved', now()
from generate_series(1, 12) n;
insert into public.program_plans (id, program_id, name, sessions_count, duration_months, price_total, is_active)
  values ('00000000-0000-0000-0000-0000000a1001', '00000000-0000-0000-0000-0000000e1001', 'خطة 12', 12, 3, 1000, true);

-- 4 تحديات منشورة لكل جلسة، ما عدا الجلسة 12 (تحديان فقط) والجلسة 7 (مسودة كلها) لاختبار التغطية.
insert into public.challenge_items (domain, age_band, program_session_id, type, prompt, options, difficulty, created_by)
select ps.domain, '6-9', ps.id, 'mcq', 'سؤال ' || ps.position || '-' || k,
       '[{"id":"a","text":"أ"},{"id":"b","text":"ب"}]'::jsonb, 1, '00000000-0000-0000-0000-0000000f0004'
from public.program_sessions ps cross join generate_series(1, 4) k
where ps.program_id = '00000000-0000-0000-0000-0000000e1001'
  and not (ps.position = 12 and k > 2);
-- تحدٍّ عام غير مرتبط بجلسة
insert into public.challenge_items (id, domain, age_band, type, prompt, options, difficulty, created_by)
  values ('00000000-0000-0000-0000-0000000aa0ff', 'psychological', '6-9', 'true_false', 'عام',
          '[{"id":"true","text":"صح"},{"id":"false","text":"خطأ"}]'::jsonb, 1, '00000000-0000-0000-0000-0000000f0004');
insert into public.challenge_answer_keys (item_id, correct, explanation)
select id, case type when 'mcq' then '{"choice":"a"}'::jsonb else '{"choice":"true"}'::jsonb end, 'شرح' from public.challenge_items;
update public.challenge_items set status = 'published', reviewed_by = '00000000-0000-0000-0000-0000000f0004', reviewed_at = now()
 where program_session_id is distinct from (select id from public.program_sessions where program_id = '00000000-0000-0000-0000-0000000e1001' and position = 7);

-- تسجيل نشط، والجلسات أسبوعية: الجلسة k موعدها (اليوم − 90 + 7(k−1)) ظهرًا بتوقيت القاهرة.
insert into public.enrollments (id, guardian_id, child_id, plan_id, status, instructor_id)
  values ('00000000-0000-0000-0000-0000000c1001', '00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000d1001', '00000000-0000-0000-0000-0000000a1001', 'pending_payment', '00000000-0000-0000-0000-0000000b1001');
update public.enrollments set status = 'active' where id = '00000000-0000-0000-0000-0000000c1001';
update public.sessions s
   set status = 'completed',
       scheduled_at = (((public.cairo_today() - 90 + 7 * (s.position - 1)) + time '12:00') at time zone 'Africa/Cairo')
 where s.enrollment_id = '00000000-0000-0000-0000-0000000c1001';

-- ── المحاكاة: يوم بيوم عبر 84 يومًا ─────────────────────────────
do $$
declare
  enr constant uuid := '00000000-0000-0000-0000-0000000c1001';
  child constant uuid := '00000000-0000-0000-0000-0000000d1001';
  base date := public.cairo_today() - 90;
  d date;
  cur_ps uuid;
  cur_pos int;
  got uuid;
  picked_item uuid;
  picked_pos int;
  picked_session uuid;
  eligible_before boolean;
  current_left boolean;
  n_assigned int := 0;
  n_null int := 0;
  first_null date;
begin
  for k in 0..83 loop
    d := base + k;
    -- الجلسة الحالية كما تحسبها دالة الإسناد
    select s.program_session_id into cur_ps from public.sessions s
     where s.enrollment_id = enr and s.status <> 'cancelled' and s.scheduled_at is not null
       and s.scheduled_at < ((d + 1) + time '00:00') at time zone 'Africa/Cairo'
     order by s.scheduled_at desc limit 1;
    if cur_ps is null then
      select s.program_session_id into cur_ps from public.sessions s where s.enrollment_id = enr and s.position = 1;
    end if;
    select position into cur_pos from public.program_sessions where id = cur_ps;

    select exists (
      select 1 from public.challenge_items i left join public.program_sessions p on p.id = i.program_session_id
       where i.status = 'published' and i.age_band = '6-9'
         and (p.position is null or p.position <= cur_pos)
         and not exists (select 1 from public.challenge_assignments a where a.child_id = child and a.item_id = i.id)
    ) into eligible_before;
    select exists (
      select 1 from public.challenge_items i
       where i.status = 'published' and i.program_session_id = cur_ps
         and not exists (select 1 from public.challenge_assignments a where a.child_id = child and a.item_id = i.id)
    ) into current_left;

    got := public.assign_daily_challenge(enr, d);
    if got is null then
      n_null := n_null + 1;
      if first_null is null then first_null := d; end if;
      continue;
    end if;
    n_assigned := n_assigned + 1;
    select item_id into picked_item from public.challenge_assignments where id = got;
    select i.program_session_id, p.position into picked_session, picked_pos
      from public.challenge_items i left join public.program_sessions p on p.id = i.program_session_id where i.id = picked_item;

    if current_left and picked_session is distinct from cur_ps then
      raise exception 'FAIL: يوم % — بقي تحدٍّ من الجلسة الحالية % لكن أُسند غيره', d, cur_pos;
    end if;
    if eligible_before and picked_pos is not null and picked_pos > cur_pos then
      raise exception 'FAIL: يوم % — أُسند تحدٍّ من جلسة قادمة (%) بينما بقي ما هو أبكر (حالية %)', d, picked_pos, cur_pos;
    end if;
  end loop;

  -- لا تكرار
  if (select count(*) from public.challenge_assignments where child_id = child)
     <> (select count(distinct item_id) from public.challenge_assignments where child_id = child) then
    raise exception 'FAIL: تحدٍّ أُسند أكثر من مرة لنفس الطفل';
  end if;
  -- المنشور المتاح: الجلسات 1..12 ما عدا 7 → (10 × 4) + 2 + 1 عام = 43
  if n_assigned <> 43 then
    raise exception 'FAIL: توقع إسناد 43 تحديًا (كل المنشور) وحصل %', n_assigned;
  end if;
  if n_null <> 84 - 43 then
    raise exception 'FAIL: توقع 41 يومًا بلا تحدٍّ بعد النفاد وحصل %', n_null;
  end if;
  raise notice 'ok - رحلة 84 يومًا: % إسنادًا بلا تكرار ولا قفز لجلسة قادمة، ونفد المخزون في يوم % (يظهر في مؤشر الصحة)', n_assigned, first_null;
end $$;

-- ── مؤشرات صحة المخزون ───────────────────────────────────────
select t.as_user('00000000-0000-0000-0000-0000000f0001');
select t.denied($q$ select public.admin_challenge_pool_health() $q$, 'ولي الأمر لا يقرأ مؤشرات صحة المخزون');
select t.as_user('00000000-0000-0000-0000-0000000f0004');
do $$
declare h jsonb := public.admin_challenge_pool_health();
begin
  perform t.ok((h #>> '{enrollments,active}')::int = 1, 'المؤشر: تسجيل نشط واحد');
  perform t.ok((h #>> '{enrollments,empty_pool}')::int = 1, 'المؤشر: مخزون الطفل نفد');
  perform t.ok((h #>> '{enrollments,without_today}')::int = 1, 'المؤشر: لا إسناد لليوم (انتهت المحاكاة قبل اليوم)');
  perform t.ok((select (p ->> 'covered_sessions')::int from jsonb_array_elements(h -> 'plans') p limit 1) = 10,
    'التغطية: 10 جلسات من 12 لها 3 تحديات منشورة على الأقل (الجلسة 7 مسودة، والجلسة 12 فيها تحديان)');
  perform t.ok((select (m ->> 'published')::int from jsonb_array_elements(h -> 'matrix') m where m ->> 'domain' = 'psychological') = 20,
    'المصفوفة: 20 تحديًا منشورًا مرتبطًا بجلسات نفسية (الجلسات 1،3،5،9،11 × 4؛ الجلسة 7 مسودة؛ والعام غير مرتبط بجلسة)');
end $$;
select '✅ challenge_journey';
